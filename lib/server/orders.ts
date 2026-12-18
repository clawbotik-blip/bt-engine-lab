import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import type Stripe from "stripe";
import type { Mailer } from "@/lib/server/email";

export type OrderStatus = "pending" | "paid" | "failed";

export interface OrderItem {
  sku: string;
  name: string;
  quantity: number;
  /** Unit price in cents. */
  unitAmount: number;
}

/** One card payment of an order that was split across two cards. */
export interface OrderPayment {
  sessionId: string;
  paymentIntentId: string;
  /** What this card was charged, in cents, tax and shipping included. */
  amount: number;
  brand: string | null;
  last4: string | null;
}

/** An order as read from a Stripe Checkout session. Amounts are cents. */
export interface OrderInput {
  stripeSessionId: string;
  stripeCustomerId: string | null;
  email: string;
  customerName: string | null;
  phone: string | null;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  currency: string;
  shippingAddress: unknown | null;
  hasFreight: boolean;
  status: OrderStatus;
  /**
   * Both payments of a split order; empty for an order paid in one go. Kept on
   * the split's record, not in the orders table, so an order read from the
   * table has none until they are attached.
   */
  payments: OrderPayment[];
}

export interface OrderRecord extends OrderInput {
  id: string;
  createdAt: Date;
  /** The status the order emails were last sent for; null until the first send succeeds. */
  notifiedStatus: OrderStatus | null;
}

/** Storage seam, so event handling can be tested without a database. */
export interface OrderStore {
  /** Whether this event was already recorded, and the order saved for the session (if any). */
  lookup(eventId: string, sessionId: string): Promise<{ processed: boolean; order: OrderRecord | null }>;
  /**
   * Saves the event id and creates or updates the session's order as one unit:
   * both are stored or neither is. The status is resolved with `nextStatus`.
   * `duplicate` is true, and nothing is written, when the event was already recorded.
   */
  recordEvent(eventId: string, data: OrderInput): Promise<{ order: OrderRecord; duplicate: boolean }>;
  /** Notes that the emails for this status went out. */
  markNotified(orderId: string, status: OrderStatus): Promise<void>;
}

/**
 * Stripe does not guarantee event order, so status only moves forward:
 * paid is final, and a late "pending" never overwrites "failed".
 */
export function nextStatus(current: OrderStatus | null, incoming: OrderStatus): OrderStatus {
  if (current === "paid" || incoming === "paid") return "paid";
  if (current === "failed") return "failed";
  return incoming;
}

const STATUS_BY_EVENT: Record<string, (session: Stripe.Checkout.Session) => OrderStatus> = {
  // Cards are paid by the time checkout completes; bank debits are still "unpaid".
  "checkout.session.completed": (s) => (s.payment_status === "unpaid" ? "pending" : "paid"),
  "checkout.session.async_payment_succeeded": () => "paid",
  "checkout.session.async_payment_failed": () => "failed",
};

/** SKUs from the "SKU:qty,SKU:qty" cart metadata, in line order. */
function skusFromMetadata(cart: string | undefined): string[] {
  if (!cart) return [];
  return cart.split(",").map((entry) => entry.slice(0, entry.lastIndexOf(":")));
}

async function readItems(stripe: Stripe, session: Stripe.Checkout.Session): Promise<OrderItem[]> {
  const fallbackSkus = skusFromMetadata(session.metadata?.cart);
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, {
    limit: 100,
    expand: ["data.price.product"],
  });
  return lineItems.data.map((line, index) => {
    const product = line.price?.product;
    const productSku = typeof product === "object" && product !== null && "metadata" in product ? product.metadata?.sku : undefined;
    return {
      sku: productSku || fallbackSkus[index] || "",
      name: line.description ?? "",
      quantity: line.quantity ?? 1,
      unitAmount: line.price?.unit_amount ?? 0,
    };
  });
}

async function orderFromSession(stripe: Stripe, session: Stripe.Checkout.Session, status: OrderStatus): Promise<OrderInput> {
  const customer = session.customer;
  return {
    stripeSessionId: session.id,
    stripeCustomerId: typeof customer === "string" ? customer : (customer?.id ?? null),
    email: session.customer_details?.email ?? session.customer_email ?? "",
    customerName: session.customer_details?.name ?? null,
    phone: session.customer_details?.phone ?? null,
    items: await readItems(stripe, session),
    subtotal: session.amount_subtotal ?? 0,
    tax: session.total_details?.amount_tax ?? 0,
    shipping: session.total_details?.amount_shipping ?? 0,
    total: session.amount_total ?? 0,
    currency: session.currency ?? "usd",
    shippingAddress: session.collected_information?.shipping_details ?? null,
    hasFreight: session.metadata?.hasFreight === "true",
    status,
    payments: [],
  };
}

/**
 * Sends the emails for the order's current status unless they already went out.
 * A failed send throws, so the webhook answers 500 and Stripe redelivers; the
 * redelivery finds the order saved but not yet notified and tries again.
 */
export async function notifyOrder(deps: { store: OrderStore; mailer: Mailer }, order: OrderRecord): Promise<void> {
  if (order.notifiedStatus === order.status) return;
  if (order.status === "paid") await deps.mailer.orderPaid(order);
  else if (order.status === "pending") await deps.mailer.orderPending(order);
  else await deps.mailer.orderFailed(order);
  await deps.store.markNotified(order.id, order.status);
}

/**
 * Applies one Stripe event. Safe to call more than once with the same event,
 * and with events in any order. Throws when the order cannot be saved or its
 * emails cannot be sent, so that Stripe's retry finishes the job.
 */
export async function handleStripeEvent(
  event: Stripe.Event,
  deps: { store: OrderStore; stripe: Stripe; mailer: Mailer },
): Promise<{ handled: boolean }> {
  const statusFor = STATUS_BY_EVENT[event.type];
  if (!statusFor) return { handled: false };

  const session = event.data.object as Stripe.Checkout.Session;
  // Only sessions created by this store's /api/checkout carry the cart. Payment
  // links or another site on the same Stripe account are not our orders.
  if (!session.metadata?.cart) return { handled: false };
  // One half of an order paid with two cards is never an order by itself; the
  // split flow records a single order once both cards are charged.
  if (session.metadata.split) return { handled: false };

  const seen = await deps.store.lookup(event.id, session.id);
  let order = seen.order;
  if (!seen.processed || !order) {
    const input = await orderFromSession(deps.stripe, session, statusFor(session));
    order = (await deps.store.recordEvent(event.id, input)).order;
  }

  await notifyOrder(deps, order);
  return { handled: true };
}

function toRecord(row: Prisma.OrderGetPayload<object>): OrderRecord {
  return {
    id: row.id,
    createdAt: row.createdAt,
    stripeSessionId: row.stripeSessionId,
    stripeCustomerId: row.stripeCustomerId,
    email: row.email,
    customerName: row.customerName,
    phone: row.phone,
    items: row.items as unknown as OrderItem[],
    subtotal: row.subtotal,
    tax: row.tax,
    shipping: row.shipping,
    total: row.total,
    currency: row.currency,
    shippingAddress: row.shippingAddress,
    hasFreight: row.hasFreight,
    status: row.status as OrderStatus,
    notifiedStatus: (row.notifiedStatus as OrderStatus | null) ?? null,
    // Not a column: the split flow attaches them from the split's own record.
    payments: [],
  };
}

export { toRecord as orderRecordFromRow };

export function prismaOrderStore(db: PrismaClient): OrderStore {
  return {
    async lookup(eventId, sessionId) {
      const [event, row] = await Promise.all([
        db.processedEvent.findUnique({ where: { id: eventId } }),
        db.order.findUnique({ where: { stripeSessionId: sessionId } }),
      ]);
      return { processed: event !== null, order: row ? toRecord(row) : null };
    },

    async recordEvent(eventId, data) {
      // `payments` is not stored on the order; see SplitCheckout.payments.
      const { payments: _payments, ...columns } = data;
      void _payments;
      const fields = {
        ...columns,
        items: data.items as unknown as Prisma.InputJsonValue,
        shippingAddress: (data.shippingAddress ?? undefined) as Prisma.InputJsonValue | undefined,
      };
      return db.$transaction(async (tx) => {
        // One writer per order at a time: without this lock two events for the
        // same session could both read the old status and the slower one would
        // overwrite "paid". The lock is released when the transaction ends.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${data.stripeSessionId}, 0))`;

        const [seen, existing] = [
          await tx.processedEvent.findUnique({ where: { id: eventId } }),
          await tx.order.findUnique({ where: { stripeSessionId: data.stripeSessionId } }),
        ];
        if (seen && existing) return { order: toRecord(existing), duplicate: true };

        const status = nextStatus((existing?.status as OrderStatus | undefined) ?? null, data.status);
        if (!seen) await tx.processedEvent.create({ data: { id: eventId } });
        const row = await tx.order.upsert({
          where: { stripeSessionId: data.stripeSessionId },
          create: { ...fields, status },
          update: { ...fields, status },
        });
        return { order: toRecord(row), duplicate: false };
      });
    },

    async markNotified(orderId, status) {
      await db.order.update({ where: { id: orderId }, data: { notifiedStatus: status } });
    },
  };
}
