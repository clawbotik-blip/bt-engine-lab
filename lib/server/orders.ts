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
}

export interface OrderRecord extends OrderInput {
  id: string;
  createdAt: Date;
}

/** Storage seam, so event handling can be tested without a database. */
export interface OrderStore {
  /** Records the event id; false when it was already recorded (a redelivery). */
  markEventProcessed(eventId: string): Promise<boolean>;
  /** Forgets the event id so Stripe's retry is handled again. */
  unmarkEvent(eventId: string): Promise<void>;
  /** Creates or updates the order for a session, resolving its status with `nextStatus`. */
  upsertOrder(data: OrderInput): Promise<{ order: OrderRecord; previousStatus: OrderStatus | null }>;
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
  };
}

/** Sends the email for a status change. Email trouble never fails the webhook. */
async function notify(mailer: Mailer, order: OrderRecord, previousStatus: OrderStatus | null): Promise<void> {
  if (order.status === previousStatus) return;
  try {
    if (order.status === "paid") await mailer.orderPaid(order);
    else if (order.status === "pending") await mailer.orderPending(order);
    else await mailer.orderFailed(order);
  } catch (err) {
    console.error(`Order email failed for ${order.id}:`, err);
  }
}

/**
 * Applies one Stripe event. Safe to call more than once with the same event,
 * and with events in any order. Throws when the order cannot be saved, after
 * un-recording the event, so that Stripe's retry is processed.
 */
export async function handleStripeEvent(
  event: Stripe.Event,
  deps: { store: OrderStore; stripe: Stripe; mailer: Mailer },
): Promise<{ handled: boolean }> {
  const statusFor = STATUS_BY_EVENT[event.type];
  if (!statusFor) return { handled: false };

  const isNew = await deps.store.markEventProcessed(event.id);
  if (!isNew) return { handled: true };

  const session = event.data.object as Stripe.Checkout.Session;
  let result: { order: OrderRecord; previousStatus: OrderStatus | null };
  try {
    const input = await orderFromSession(deps.stripe, session, statusFor(session));
    result = await deps.store.upsertOrder(input);
  } catch (err) {
    await deps.store.unmarkEvent(event.id);
    throw err;
  }

  await notify(deps.mailer, result.order, result.previousStatus);
  return { handled: true };
}

const UNIQUE_VIOLATION = "P2002";

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === UNIQUE_VIOLATION;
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
  };
}

export { toRecord as orderRecordFromRow };

export function prismaOrderStore(db: PrismaClient): OrderStore {
  return {
    async markEventProcessed(eventId) {
      try {
        await db.processedEvent.create({ data: { id: eventId } });
        return true;
      } catch (err) {
        if (isUniqueViolation(err)) return false;
        throw err;
      }
    },

    async unmarkEvent(eventId) {
      await db.processedEvent.deleteMany({ where: { id: eventId } });
    },

    async upsertOrder(data) {
      const fields = {
        ...data,
        items: data.items as unknown as Prisma.InputJsonValue,
        shippingAddress: (data.shippingAddress ?? undefined) as Prisma.InputJsonValue | undefined,
      };
      // Read and write in one transaction so two events for the same session
      // cannot both decide the status from the same stale row.
      return db.$transaction(async (tx) => {
        const existing = await tx.order.findUnique({ where: { stripeSessionId: data.stripeSessionId } });
        const previousStatus = (existing?.status as OrderStatus | undefined) ?? null;
        const status = nextStatus(previousStatus, data.status);
        const row = await tx.order.upsert({
          where: { stripeSessionId: data.stripeSessionId },
          create: { ...fields, status },
          update: { ...fields, status },
        });
        return { order: toRecord(row), previousStatus };
      });
    },
  };
}
