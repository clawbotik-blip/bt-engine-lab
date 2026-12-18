import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { OrderItem, OrderPayment, OrderRecord } from "@/lib/server/orders";

/**
 * started: payment 1 not yet made. first_held: the first card is held and the
 * second payment page is open. paid and cancelled are final.
 */
export type SplitStatus = "started" | "first_held" | "paid" | "cancelled";

/** One order being paid with two cards. Amounts are cents. */
export interface SplitRecord {
  id: string;
  items: OrderItem[];
  /** Items subtotal: what the two cards share between them. */
  subtotal: number;
  firstCardCents: number;
  hasFreight: boolean;
  status: SplitStatus;
  stripeCustomerId: string | null;
  part1SessionId: string | null;
  part1PaymentId: string | null;
  part2SessionId: string | null;
  part2PaymentId: string | null;
  part2Url: string | null;
  heldAt: Date | null;
  alertedAt: Date | null;
  /** What each card was charged; empty until both are. */
  payments: OrderPayment[];
  createdAt: Date;
  updatedAt: Date;
}

/** Storage seam, so the split flow can be tested without a database. */
export interface SplitStore {
  create(data: { items: OrderItem[]; subtotal: number; firstCardCents: number; hasFreight: boolean }): Promise<SplitRecord>;
  get(id: string): Promise<SplitRecord | null>;
  setPart1Session(id: string, sessionId: string): Promise<void>;
  /**
   * started → first_held, once. The redirect and the webhook both call this;
   * only the first sets the hold's details, and both get the row as it stands
   * afterwards. A split that is no longer `started` is returned unchanged.
   */
  markFirstHeld(id: string, data: { stripeCustomerId: string; part1PaymentId: string }): Promise<SplitRecord>;
  /**
   * Saves the payment 2 page, unless one is already saved: the first wins.
   * Returns the row as it stands, so a caller can tell whether its page won.
   */
  setPart2Session(id: string, data: { sessionId: string; url: string }): Promise<SplitRecord>;
  setPart2Payment(id: string, paymentId: string): Promise<void>;
  /** Saves what each card was charged, once both have been. */
  setPayments(id: string, payments: OrderPayment[]): Promise<void>;
  /** Moves to `to` only from one of `from`. True when this call made the move. */
  transition(id: string, from: SplitStatus[], to: SplitStatus): Promise<boolean>;
  /** Notes that the owner was alerted. True only the first time. */
  markAlerted(id: string): Promise<boolean>;
}

function toRecord(row: Prisma.SplitCheckoutGetPayload<object>): SplitRecord {
  return {
    ...row,
    items: row.items as unknown as OrderItem[],
    status: row.status as SplitStatus,
    payments: (row.payments as unknown as OrderPayment[] | null) ?? [],
  };
}

export function prismaSplitStore(db: PrismaClient): SplitStore {
  const table = db.splitCheckout;

  async function get(id: string): Promise<SplitRecord | null> {
    const row = await table.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  return {
    async create(data) {
      return toRecord(await table.create({ data: { ...data, items: data.items as unknown as Prisma.InputJsonValue } }));
    },

    get,

    async setPart1Session(id, sessionId) {
      await table.update({ where: { id }, data: { part1SessionId: sessionId } });
    },

    async markFirstHeld(id, data) {
      // Conditional on the current status, so two callers cannot both set it.
      await table.updateMany({
        where: { id, status: "started" },
        data: { ...data, status: "first_held", heldAt: new Date() },
      });
      const row = await get(id);
      if (!row) throw new Error(`Split ${id} not found`);
      return row;
    },

    async setPart2Session(id, { sessionId, url }) {
      await table.updateMany({ where: { id, part2SessionId: null }, data: { part2SessionId: sessionId, part2Url: url } });
      const row = await get(id);
      if (!row) throw new Error(`Split ${id} not found`);
      return row;
    },

    async setPart2Payment(id, paymentId) {
      await table.update({ where: { id }, data: { part2PaymentId: paymentId } });
    },

    async setPayments(id, payments) {
      await table.update({ where: { id }, data: { payments: payments as unknown as Prisma.InputJsonValue } });
    },

    async transition(id, from, to) {
      const { count } = await table.updateMany({ where: { id, status: { in: from } }, data: { status: to } });
      return count === 1;
    },

    async markAlerted(id) {
      const { count } = await table.updateMany({ where: { id, alertedAt: null }, data: { alertedAt: new Date() } });
      return count === 1;
    },
  };
}

/**
 * Fills in `payments` on the orders that were paid with two cards, from their
 * split records. The orders table itself has no such column. Reading the split
 * table is best-effort: if it is missing or unreachable the orders come back
 * as they are, so the orders list never fails because of this feature.
 */
export async function attachSplitPayments(db: PrismaClient, orders: OrderRecord[]): Promise<OrderRecord[]> {
  if (orders.length === 0) return orders;
  try {
    const rows = await db.splitCheckout.findMany({
      where: { part2SessionId: { in: orders.map((order) => order.stripeSessionId) } },
    });
    const bySession = new Map(rows.map((row) => [row.part2SessionId, toRecord(row).payments]));
    return orders.map((order) => {
      const payments = bySession.get(order.stripeSessionId);
      return payments?.length ? { ...order, payments } : order;
    });
  } catch (err) {
    console.error("Could not load split payments:", err);
    return orders;
  }
}
