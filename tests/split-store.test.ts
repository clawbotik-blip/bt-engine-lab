import { describe, expect, it } from "vitest";
import { prismaSplitStore } from "@/lib/server/split-store";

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

  it("marks the owner alerted only the first time", async () => {
    const store = prismaSplitStore(fakeDb().db);
    const { id } = await store.create(NEW_SPLIT);
    expect(await store.markAlerted(id)).toBe(true);
    expect(await store.markAlerted(id)).toBe(false);
  });
});
