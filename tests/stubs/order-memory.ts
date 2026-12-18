import { nextStatus, type OrderRecord, type OrderStore } from "@/lib/server/orders";

/**
 * An in-memory OrderStore with the same contract as the Prisma one, including
 * that the orders table keeps no per-card payments: a saved order reads back
 * with none.
 */
export function memoryOrderStore() {
  const events = new Set<string>();
  const orders = new Map<string, OrderRecord>();
  const store: OrderStore = {
    async lookup(eventId, sessionId) {
      return { processed: events.has(eventId), order: orders.get(sessionId) ?? null };
    },
    async recordEvent(eventId, data) {
      const existing = orders.get(data.stripeSessionId);
      if (events.has(eventId) && existing) return { order: existing, duplicate: true };
      const order: OrderRecord = {
        ...data,
        payments: [],
        status: nextStatus(existing?.status ?? null, data.status),
        id: existing?.id ?? `order_${orders.size + 1}`,
        createdAt: existing?.createdAt ?? new Date(0),
        notifiedStatus: existing?.notifiedStatus ?? null,
      };
      events.add(eventId);
      orders.set(data.stripeSessionId, order);
      return { order, duplicate: false };
    },
    async markNotified(orderId, status) {
      for (const [key, order] of orders) {
        if (order.id === orderId) orders.set(key, { ...order, notifiedStatus: status });
      }
    },
  };
  return { store, orders, events };
}
