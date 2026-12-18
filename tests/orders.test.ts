import { beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import {
  handleStripeEvent,
  nextStatus,
  orderRecordFromRow,
  prismaOrderStore,
  type OrderInput,
  type OrderRecord,
  type OrderStatus,
  type OrderStore,
} from "@/lib/server/orders";
import type { Mailer } from "@/lib/server/email";

/** An in-memory OrderStore with the same contract as the Prisma one. */
function memoryStore() {
  const events = new Set<string>();
  const orders = new Map<string, OrderRecord>();
  let records = 0;
  let failNextRecord = false;
  const store: OrderStore = {
    async lookup(eventId, sessionId) {
      return { processed: events.has(eventId), order: orders.get(sessionId) ?? null };
    },
    // Event id and order are saved together or not at all.
    async recordEvent(eventId, data: OrderInput) {
      if (failNextRecord) {
        failNextRecord = false;
        throw new Error("database unavailable");
      }
      const existing = orders.get(data.stripeSessionId);
      if (events.has(eventId) && existing) return { order: existing, duplicate: true };
      records += 1;
      const order: OrderRecord = {
        ...data,
        status: nextStatus(existing?.status ?? null, data.status),
        id: existing?.id ?? `order_${orders.size + 1}`,
        createdAt: existing?.createdAt ?? new Date(0),
        notifiedStatus: existing?.notifiedStatus ?? null,
      };
      events.add(eventId);
      orders.set(data.stripeSessionId, order);
      return { order, duplicate: false };
    },
    async markNotified(orderId, status: OrderStatus) {
      for (const [key, order] of orders) {
        if (order.id === orderId) orders.set(key, { ...order, notifiedStatus: status });
      }
    },
  };
  return {
    store,
    events,
    orders,
    recordCount: () => records,
    failNextRecord: () => {
      failNextRecord = true;
    },
  };
}

function spyMailer() {
  return {
    orderPaid: vi.fn<Mailer["orderPaid"]>().mockResolvedValue(undefined),
    orderPending: vi.fn<Mailer["orderPending"]>().mockResolvedValue(undefined),
    orderFailed: vi.fn<Mailer["orderFailed"]>().mockResolvedValue(undefined),
    splitNeedsAttention: vi.fn<Mailer["splitNeedsAttention"]>().mockResolvedValue(undefined),
  };
}

const LINE_ITEMS = [
  {
    description: "SCO Series — CO₂ Incubators — SCO2W (Water Jacket, 1.8 cu.ft, 115V)",
    quantity: 2,
    amount_total: 837600,
    price: { unit_amount: 418800, product: { id: "prod_1", metadata: { sku: "BTE-CLT-INC-0002" } } },
  },
];

function fakeStripe(lineItems: unknown[] = LINE_ITEMS) {
  const listLineItems = vi.fn().mockResolvedValue({ data: lineItems });
  return { stripe: { checkout: { sessions: { listLineItems } } } as unknown as Stripe, listLineItems };
}

function session(overrides: Record<string, unknown> = {}) {
  return {
    id: "cs_test_1",
    object: "checkout.session",
    payment_status: "paid",
    amount_subtotal: 837600,
    amount_total: 914040,
    currency: "usd",
    total_details: { amount_tax: 76440, amount_shipping: 0, amount_discount: 0 },
    customer: "cus_1",
    customer_email: null,
    customer_details: { email: "buyer@lab.test", name: "Dr. Buyer", phone: "+13105550100" },
    collected_information: {
      shipping_details: { name: "Receiving Dock", address: { line1: "1 Lab Way", city: "LA", state: "CA", postal_code: "90001", country: "US" } },
    },
    metadata: { cart: "BTE-CLT-INC-0002:2", hasFreight: "true" },
    ...overrides,
  };
}

function event(type: string, id: string, data: Record<string, unknown> = session()): Stripe.Event {
  return { id, type, data: { object: data } } as unknown as Stripe.Event;
}

describe("nextStatus", () => {
  it("takes the incoming status for a new order", () => {
    expect(nextStatus(null, "pending")).toBe("pending");
    expect(nextStatus(null, "paid")).toBe("paid");
  });

  it("never moves a paid order back", () => {
    expect(nextStatus("paid", "pending")).toBe("paid");
    expect(nextStatus("paid", "failed")).toBe("paid");
  });

  it("lets a pending or failed order become paid", () => {
    expect(nextStatus("pending", "paid")).toBe("paid");
    expect(nextStatus("failed", "paid")).toBe("paid");
  });

  it("keeps a failed order failed when a late pending arrives", () => {
    expect(nextStatus("failed", "pending")).toBe("failed");
    expect(nextStatus("pending", "failed")).toBe("failed");
  });
});

describe("handleStripeEvent", () => {
  let mem: ReturnType<typeof memoryStore>;
  let mailer: ReturnType<typeof spyMailer>;
  let stripe: Stripe;

  beforeEach(() => {
    mem = memoryStore();
    mailer = spyMailer();
    stripe = fakeStripe().stripe;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  const run = (e: Stripe.Event) => handleStripeEvent(e, { store: mem.store, stripe, mailer });

  it("records a paid card order and sends the order emails once", async () => {
    expect(await run(event("checkout.session.completed", "evt_1"))).toEqual({ handled: true });

    const order = mem.orders.get("cs_test_1")!;
    expect(order).toMatchObject({
      stripeSessionId: "cs_test_1",
      stripeCustomerId: "cus_1",
      email: "buyer@lab.test",
      customerName: "Dr. Buyer",
      phone: "+13105550100",
      subtotal: 837600,
      tax: 76440,
      shipping: 0,
      total: 914040,
      currency: "usd",
      hasFreight: true,
      status: "paid",
      items: [
        {
          sku: "BTE-CLT-INC-0002",
          name: "SCO Series — CO₂ Incubators — SCO2W (Water Jacket, 1.8 cu.ft, 115V)",
          quantity: 2,
          unitAmount: 418800,
        },
      ],
    });
    expect(order.shippingAddress).toMatchObject({ name: "Receiving Dock", address: { postal_code: "90001" } });
    expect(mailer.orderPaid).toHaveBeenCalledTimes(1);
    expect(mailer.orderPaid).toHaveBeenCalledWith(expect.objectContaining({ id: order.id, status: "paid" }));
    expect(order.notifiedStatus).toBe("paid");
    expect(mailer.orderPending).not.toHaveBeenCalled();
  });

  it("ignores a second delivery of the same event", async () => {
    await run(event("checkout.session.completed", "evt_1"));
    expect(await run(event("checkout.session.completed", "evt_1"))).toEqual({ handled: true });
    expect(mem.recordCount()).toBe(1);
    expect(mailer.orderPaid).toHaveBeenCalledTimes(1);
  });

  it("holds a bank payment as pending, then marks it paid when it clears", async () => {
    await run(event("checkout.session.completed", "evt_1", session({ payment_status: "unpaid" })));
    expect(mem.orders.get("cs_test_1")!.status).toBe("pending");
    expect(mailer.orderPending).toHaveBeenCalledTimes(1);
    expect(mailer.orderPaid).not.toHaveBeenCalled();

    await run(event("checkout.session.async_payment_succeeded", "evt_2"));
    expect(mem.orders.get("cs_test_1")!.status).toBe("paid");
    expect(mailer.orderPaid).toHaveBeenCalledTimes(1);
    expect(mem.orders.size).toBe(1);
  });

  it("keeps an order paid when the completed event arrives after the payment event", async () => {
    await run(event("checkout.session.async_payment_succeeded", "evt_2"));
    await run(event("checkout.session.completed", "evt_1", session({ payment_status: "unpaid" })));
    expect(mem.orders.get("cs_test_1")!.status).toBe("paid");
    expect(mailer.orderPaid).toHaveBeenCalledTimes(1);
    expect(mailer.orderPending).not.toHaveBeenCalled();
  });

  it("marks a failed bank payment and tells sales, and can still become paid", async () => {
    await run(event("checkout.session.completed", "evt_1", session({ payment_status: "unpaid" })));
    await run(event("checkout.session.async_payment_failed", "evt_2", session({ payment_status: "unpaid" })));
    expect(mem.orders.get("cs_test_1")!.status).toBe("failed");
    expect(mailer.orderFailed).toHaveBeenCalledTimes(1);

    await run(event("checkout.session.async_payment_succeeded", "evt_3"));
    expect(mem.orders.get("cs_test_1")!.status).toBe("paid");
    expect(mailer.orderPaid).toHaveBeenCalledTimes(1);
  });

  it("treats a fully discounted order as paid", async () => {
    await run(event("checkout.session.completed", "evt_1", session({ payment_status: "no_payment_required" })));
    expect(mem.orders.get("cs_test_1")!.status).toBe("paid");
  });

  it("leaves unrelated events alone", async () => {
    expect(await run(event("payment_intent.succeeded", "evt_9"))).toEqual({ handled: false });
    expect(mem.orders.size).toBe(0);
    expect(mem.events.size).toBe(0);
  });

  it("falls back to the cart metadata for SKUs the line items do not carry", async () => {
    stripe = fakeStripe([
      { description: "Item", quantity: 2, amount_total: 837600, price: { unit_amount: 418800, product: "prod_1" } },
    ]).stripe;
    await run(event("checkout.session.completed", "evt_1"));
    expect(mem.orders.get("cs_test_1")!.items[0]).toMatchObject({ sku: "BTE-CLT-INC-0002", quantity: 2, unitAmount: 418800 });
  });

  it("records an order even when optional customer details are missing", async () => {
    await run(
      event(
        "checkout.session.completed",
        "evt_1",
        session({
          customer: null,
          customer_details: null,
          customer_email: "fallback@lab.test",
          collected_information: null,
          total_details: null,
          amount_subtotal: null,
          metadata: { cart: "BTE-CLT-INC-0002:2" },
        }),
      ),
    );
    expect(mem.orders.get("cs_test_1")).toMatchObject({
      email: "fallback@lab.test",
      customerName: null,
      phone: null,
      stripeCustomerId: null,
      shippingAddress: null,
      tax: 0,
      shipping: 0,
      subtotal: 0,
      hasFreight: false,
    });
  });

  it("ignores checkout sessions that did not come from this store's cart", async () => {
    expect(await run(event("checkout.session.completed", "evt_1", session({ metadata: null })))).toEqual({ handled: false });
    expect(await run(event("checkout.session.completed", "evt_2", session({ metadata: { other: "site" } })))).toEqual({
      handled: false,
    });
    expect(mem.orders.size).toBe(0);
    expect(mem.events.size).toBe(0);
    expect(mailer.orderPaid).not.toHaveBeenCalled();
  });

  it("keeps the order and asks Stripe to retry when the order email fails, then sends it on redelivery", async () => {
    mailer.orderPaid.mockRejectedValueOnce(new Error("email provider down"));
    await expect(run(event("checkout.session.completed", "evt_1"))).rejects.toThrow("email provider down");
    expect(mem.orders.get("cs_test_1")).toMatchObject({ status: "paid", notifiedStatus: null });

    // Stripe redelivers the same event: the order is not recorded again, the email is.
    await expect(run(event("checkout.session.completed", "evt_1"))).resolves.toEqual({ handled: true });
    expect(mem.recordCount()).toBe(1);
    expect(mailer.orderPaid).toHaveBeenCalledTimes(2);
    expect(mem.orders.get("cs_test_1")!.notifiedStatus).toBe("paid");

    await run(event("checkout.session.completed", "evt_1"));
    expect(mailer.orderPaid).toHaveBeenCalledTimes(2);
  });

  it("sends a missed order email when a later event for the same order arrives", async () => {
    mailer.orderPaid.mockRejectedValueOnce(new Error("email provider down"));
    await expect(run(event("checkout.session.async_payment_succeeded", "evt_2"))).rejects.toThrow();
    await run(event("checkout.session.completed", "evt_1", session({ payment_status: "unpaid" })));
    expect(mem.orders.get("cs_test_1")).toMatchObject({ status: "paid", notifiedStatus: "paid" });
    expect(mailer.orderPaid).toHaveBeenCalledTimes(2);
    expect(mailer.orderPending).not.toHaveBeenCalled();
  });

  it("lets Stripe retry when the order cannot be saved", async () => {
    mem.failNextRecord();
    await expect(run(event("checkout.session.completed", "evt_1"))).rejects.toThrow("database unavailable");
    expect(mem.events.has("evt_1")).toBe(false);
    expect(mailer.orderPaid).not.toHaveBeenCalled();

    await run(event("checkout.session.completed", "evt_1"));
    expect(mem.orders.get("cs_test_1")!.status).toBe("paid");
    expect(mailer.orderPaid).toHaveBeenCalledTimes(1);
  });
});

/** A stand-in for the Prisma client that records what was called, in order. */
function fakeDb(state: { event?: { id: string } | null; row?: Record<string, unknown> | null } = {}) {
  const calls: string[] = [];
  const row = (data: Record<string, unknown>) => ({
    id: "order_1",
    createdAt: new Date(0),
    stripeCustomerId: null,
    customerName: null,
    phone: null,
    shippingAddress: null,
    notifiedStatus: null,
    ...data,
  });
  const tx = {
    $executeRaw: vi.fn(async () => {
      calls.push("lock");
      return 1;
    }),
    processedEvent: {
      findUnique: vi.fn(async () => {
        calls.push("event.find");
        return state.event ?? null;
      }),
      create: vi.fn(async () => {
        calls.push("event.create");
        return {};
      }),
    },
    order: {
      findUnique: vi.fn(async () => {
        calls.push("order.find");
        return state.row ? row(state.row) : null;
      }),
      upsert: vi.fn(async (args: { create: Record<string, unknown> }) => {
        calls.push("order.upsert");
        return row(args.create);
      }),
    },
  };
  const db = {
    $transaction: vi.fn(async (fn: (t: typeof tx) => Promise<unknown>) => {
      calls.push("begin");
      const result = await fn(tx);
      calls.push("commit");
      return result;
    }),
  };
  return { db: db as unknown as Parameters<typeof prismaOrderStore>[0], tx, calls };
}

const INPUT: OrderInput = {
  stripeSessionId: "cs_test_1",
  stripeCustomerId: "cus_1",
  email: "buyer@lab.test",
  customerName: null,
  phone: null,
  items: [{ sku: "BTE-CLT-INC-0002", name: "Incubator", quantity: 1, unitAmount: 418800 }],
  subtotal: 418800,
  tax: 0,
  shipping: 0,
  total: 418800,
  currency: "usd",
  shippingAddress: null,
  hasFreight: true,
  status: "pending",
  payments: [],
};

describe("prismaOrderStore.recordEvent", () => {
  it("saves the event id and the order in one transaction, under a per-order lock", async () => {
    const { db, calls } = fakeDb();
    const result = await prismaOrderStore(db).recordEvent("evt_1", INPUT);
    expect(calls).toEqual(["begin", "lock", "event.find", "order.find", "event.create", "order.upsert", "commit"]);
    expect(result).toMatchObject({ duplicate: false, order: { stripeSessionId: "cs_test_1", status: "pending" } });
  });

  it("does not write anything for an event it has already recorded", async () => {
    const { db, calls, tx } = fakeDb({ event: { id: "evt_1" }, row: { ...INPUT, status: "paid" } });
    const result = await prismaOrderStore(db).recordEvent("evt_1", INPUT);
    expect(result).toMatchObject({ duplicate: true, order: { status: "paid" } });
    expect(calls).not.toContain("order.upsert");
    expect(tx.processedEvent.create).not.toHaveBeenCalled();
  });

  it("never moves a paid order back when a late pending event is recorded", async () => {
    const { db, tx } = fakeDb({ row: { ...INPUT, status: "paid" } });
    await prismaOrderStore(db).recordEvent("evt_late", INPUT);
    const args = tx.order.upsert.mock.calls[0][0] as unknown as { update: { status: string } };
    expect(args.update.status).toBe("paid");
  });
});

describe("split sessions", () => {
  it("are left to the split handler even if one carried a cart", async () => {
    const mem = memoryStore();
    const mailer = spyMailer();
    const result = await handleStripeEvent(
      event("checkout.session.completed", "evt_split_1", session({ metadata: { split: "split_1", part: "1", cart: "BTE-CLT-INC-0002:1" } })),
      { store: mem.store, stripe: fakeStripe().stripe, mailer },
    );
    expect(result).toEqual({ handled: false });
    expect(mem.orders.size).toBe(0);
    expect(mailer.orderPaid).not.toHaveBeenCalled();
  });
});

describe("order payments", () => {
  it("records no separate payments for an ordinary order", async () => {
    const mem = memoryStore();
    await handleStripeEvent(event("checkout.session.completed", "evt_pay_1"), {
      store: mem.store,
      stripe: fakeStripe().stripe,
      mailer: spyMailer(),
    });
    expect(mem.orders.get("cs_test_1")?.payments).toEqual([]);
  });

  it("reads an order row as having no separate payments", () => {
    const row = { ...INPUT, id: "o1", createdAt: new Date(0), updatedAt: new Date(0), notifiedStatus: null };
    expect(orderRecordFromRow(row as unknown as Parameters<typeof orderRecordFromRow>[0]).payments).toEqual([]);
  });

  it("never writes payments to the orders table, which has no such column", async () => {
    const { db, tx } = fakeDb();
    const payments = [
      { sessionId: "cs_a", paymentIntentId: "pi_a", amount: 274469, brand: "visa", last4: "4242" },
      { sessionId: "cs_b", paymentIntentId: "pi_b", amount: 183486, brand: "mastercard", last4: "4444" },
    ];
    await prismaOrderStore(db).recordEvent("evt_split", { ...INPUT, payments });
    const args = tx.order.upsert.mock.calls[0][0] as unknown as { create: object; update: object };
    expect(args.create).not.toHaveProperty("payments");
    expect(args.update).not.toHaveProperty("payments");
  });
});
