import type { SplitRecord, SplitStore } from "@/lib/server/split-store";

/** An in-memory SplitStore with the same contract as the Prisma one. */
export function memorySplitStore(now: () => Date = () => new Date()) {
  const rows = new Map<string, SplitRecord>();
  const must = (id: string): SplitRecord => {
    const row = rows.get(id);
    if (!row) throw new Error(`Split ${id} not found`);
    return row;
  };
  const store: SplitStore = {
    async create(data) {
      const row: SplitRecord = {
        ...data,
        id: `split_${rows.size + 1}`,
        status: "started",
        stripeCustomerId: null,
        part1SessionId: null,
        part1PaymentId: null,
        part2SessionId: null,
        part2PaymentId: null,
        part2Url: null,
        heldAt: null,
        alertedAt: null,
        payments: [],
        createdAt: now(),
        updatedAt: now(),
      };
      rows.set(row.id, row);
      return { ...row };
    },
    async get(id) {
      const row = rows.get(id);
      return row ? { ...row } : null;
    },
    async setPart1Session(id, sessionId) {
      must(id).part1SessionId = sessionId;
    },
    async markFirstHeld(id, data) {
      const row = must(id);
      if (row.status === "started") Object.assign(row, data, { status: "first_held", heldAt: now() });
      return { ...row };
    },
    async setPart2Session(id, { sessionId, url }) {
      const row = must(id);
      if (!row.part2SessionId) Object.assign(row, { part2SessionId: sessionId, part2Url: url });
      return { ...row };
    },
    async setPart2Payment(id, paymentId) {
      must(id).part2PaymentId = paymentId;
    },
    async setPayments(id, payments) {
      must(id).payments = payments;
    },
    async transition(id, from, to) {
      const row = rows.get(id);
      if (!row || !from.includes(row.status)) return false;
      row.status = to;
      return true;
    },
    async markAlerted(id) {
      const row = rows.get(id);
      if (!row || row.alertedAt) return false;
      row.alertedAt = now();
      return true;
    },
  };
  return { store, rows };
}
