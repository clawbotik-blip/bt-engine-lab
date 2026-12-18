import { describe, expect, it, vi } from "vitest";
import type { OrderRecord } from "@/lib/server/orders";
import { attachSplitPayments, prismaSplitStore } from "@/lib/server/split-store";

type Row = Record<string, unknown> & { id: string; status: string };

/** Stands in for the Prisma delegate: just the calls the store makes, kept in memory. */
function fakeDb() {
  const rows = new Map<string, Row>();
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, want]) => {
      const have = row[key] ?? null;
      if (want !== null && typeof want === "object" && "in" in want) return (want.in as unknown[]).includes(have);
      return have === want;
    });
  const splitCheckout = {
    async create({ data }: { data: Record<string, unknown> }) {
      const row: Row = {
        status: "started",
        stripeCustomerId: null,
        part1SessionId: null,
        part1PaymentId: null,
        part2SessionId: null,
        part2PaymentId: null,
        part2Url: null,
        heldAt: null,
        alertedAt: null,
        payments: null,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        ...data,
        id: `split_${rows.size + 1}`,
      };
      rows.set(row.id, row);
      return row;
    },
    async findUnique({ where }: { where: { id: string } }) {
      return rows.get(where.id) ?? null;
    },
    async update({ where, data }: { where: { id: string }; data: Record<string, unknown> }) {
      const row = rows.get(where.id);
      if (!row) throw new Error("not found");
      Object.assign(row, data);
      return row;
    },
    async findMany({ where }: { where: { part2SessionId: { in: string[] } } }) {
      return [...rows.values()].filter((row) => where.part2SessionId.in.includes(row.part2SessionId as string));
    },
    async updateMany({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) {
      let count = 0;
      for (const row of rows.values()) {
        if (!matches(row, where)) continue;
        Object.assign(row, data);
        count += 1;
      }
      return { count };
    },
  };
  return { db: { splitCheckout } as unknown as Parameters<typeof prismaSplitStore>[0], rows };
}

const NEW_SPLIT = {
  items: [{ sku: "BTE-CLT-INC-0002", name: "Incubator", quantity: 1, unitAmount: 418800 }],
  subtotal: 418800,
  firstCardCents: 250000,
  hasFreight: false,
};

describe("prismaSplitStore", () => {
  it("creates a split in the started state and reads it back", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const created = await store.create(NEW_SPLIT);
    expect(created).toMatchObject({ ...NEW_SPLIT, status: "started", heldAt: null, part2Url: null });
    expect(await store.get(created.id)).toEqual(created);
    expect(await store.get("nope")).toBeNull();
  });

  it("holds the first card once: a second call keeps the first hold's details", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const { id } = await store.create(NEW_SPLIT);
    const first = await store.markFirstHeld(id, { stripeCustomerId: "cus_1", part1PaymentId: "pi_1" });
    const second = await store.markFirstHeld(id, { stripeCustomerId: "cus_other", part1PaymentId: "pi_other" });
    expect(first.status).toBe("first_held");
    expect(first.heldAt).toBeInstanceOf(Date);
    expect(second).toMatchObject({ stripeCustomerId: "cus_1", part1PaymentId: "pi_1", heldAt: first.heldAt });
  });

  it("does not hold a split that was already cancelled", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const { id } = await store.create(NEW_SPLIT);
    await store.transition(id, ["started"], "cancelled");
    const row = await store.markFirstHeld(id, { stripeCustomerId: "cus_1", part1PaymentId: "pi_1" });
    expect(row).toMatchObject({ status: "cancelled", heldAt: null });
  });

  it("moves between states only from the states allowed, and only once", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const { id } = await store.create(NEW_SPLIT);
    expect(await store.transition(id, ["first_held"], "cancelled")).toBe(false);
    await store.markFirstHeld(id, { stripeCustomerId: "cus_1", part1PaymentId: "pi_1" });
    expect(await store.transition(id, ["first_held"], "cancelled")).toBe(true);
    expect(await store.transition(id, ["first_held"], "cancelled")).toBe(false);
    expect((await store.get(id))?.status).toBe("cancelled");
  });

  it("records each session and the second payment", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const { id } = await store.create(NEW_SPLIT);
    await store.setPart1Session(id, "cs_1");
    await store.setPart2Session(id, { sessionId: "cs_2", url: "https://pay.test/2" });
    await store.setPart2Payment(id, "pi_2");
    expect(await store.get(id)).toMatchObject({
      part1SessionId: "cs_1",
      part2SessionId: "cs_2",
      part2Url: "https://pay.test/2",
      part2PaymentId: "pi_2",
    });
  });

  it("has no payments until both cards are charged, then keeps what each was charged", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const { id, payments } = await store.create(NEW_SPLIT);
    expect(payments).toEqual([]);
    const charged = [
      { sessionId: "cs_1", paymentIntentId: "pi_1", amount: 274469, brand: "visa", last4: "4242" },
      { sessionId: "cs_2", paymentIntentId: "pi_2", amount: 183486, brand: "mastercard", last4: "4444" },
    ];
    await store.setPayments(id, charged);
    expect((await store.get(id))?.payments).toEqual(charged);
  });

  it("keeps the first payment 2 page saved and tells a later caller which one won", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const { id } = await store.create(NEW_SPLIT);
    const first = await store.setPart2Session(id, { sessionId: "cs_a", url: "https://pay.test/a" });
    const later = await store.setPart2Session(id, { sessionId: "cs_b", url: "https://pay.test/b" });
    expect(first.part2SessionId).toBe("cs_a");
    expect(later).toMatchObject({ part2SessionId: "cs_a", part2Url: "https://pay.test/a" });
  });

  it("marks the owner alerted only the first time", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const { id } = await store.create(NEW_SPLIT);
    expect(await store.markAlerted(id)).toBe(true);
    expect(await store.markAlerted(id)).toBe(false);
  });
});

describe("attachSplitPayments", () => {
  const order = (stripeSessionId: string) => ({ stripeSessionId, payments: [] }) as unknown as OrderRecord;
  const charged = [
    { sessionId: "cs_1", paymentIntentId: "pi_1", amount: 274469, brand: "visa", last4: "4242" },
    { sessionId: "cs_2", paymentIntentId: "pi_2", amount: 183486, brand: "mastercard", last4: "4444" },
  ];

  it("gives a split order its two payments and leaves other orders alone", async () => {
    const { db } = fakeDb();
    const store = prismaSplitStore(db);
    const { id } = await store.create(NEW_SPLIT);
    await store.setPart2Session(id, { sessionId: "cs_2", url: "https://pay.test/2" });
    await store.setPayments(id, charged);

    const [split, ordinary] = await attachSplitPayments(db, [order("cs_2"), order("cs_ordinary")]);
    expect(split.payments).toEqual(charged);
    expect(ordinary.payments).toEqual([]);
  });

  it("returns the orders unchanged when the split table cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const db = { splitCheckout: { findMany: async () => Promise.reject(new Error("relation does not exist")) } };
    const orders = [order("cs_2")];
    expect(await attachSplitPayments(db as unknown as Parameters<typeof attachSplitPayments>[0], orders)).toEqual(orders);
  });

  it("does not ask the database when there are no orders", async () => {
    const db = { splitCheckout: { findMany: async () => Promise.reject(new Error("should not be called")) } };
    expect(await attachSplitPayments(db as unknown as Parameters<typeof attachSplitPayments>[0], [])).toEqual([]);
  });
});
