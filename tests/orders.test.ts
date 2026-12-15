import { beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import {
  handleStripeEvent,
  nextStatus,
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
  let upserts = 0;
  let failNextUpsert = false;
  const store: OrderStore = {
    async markEventProcessed(id) {
      if (events.has(id)) return false;
      events.add(id);
      return true;
    },
    async unmarkEvent(id) {
      events.delete(id);
    },
    async upsertOrder(data: OrderInput) {
      if (failNextUpsert) {
        failNextUpsert = false;
        throw new Error("database unavailable");
      }
      upserts += 1;
      const existing = orders.get(data.stripeSessionId);
      const previousStatus: OrderStatus | null = existing?.status ?? null;
      const order: OrderRecord = {
        ...data,
        status: nextStatus(previousStatus, data.status),
        id: existing?.id ?? `order_${orders.size + 1}`,
        createdAt: existing?.createdAt ?? new Date(0),
      };
      orders.set(data.stripeSessionId, order);
      return { order, previousStatus };
    },
  };
  return {
    store,
    events,
    orders,
    upsertCount: () => upserts,
    failNextUpsert: () => {
      failNextUpsert = true;
    },
  };
}

function spyMailer() {
  return {
    orderPaid: vi.fn<Mailer["orderPaid"]>().mockResolvedValue(undefined),
    orderPending: vi.fn<Mailer["orderPending"]>().mockResolvedValue(undefined),
    orderFailed: vi.fn<Mailer["orderFailed"]>().mockResolvedValue(undefined),
  };
}

const LINE_ITEMS = [
  {
    description: "SCO Series — CO₂ Incubators — SCO2W (Water Jacket, 1.8 cu.ft, 115V)",
    quantity: 2,
    amount_total: 837600,
    price: { unit_amount: 418800, product: { id: "prod_1", metadata: { sku: "SCO2W" } } },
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
    metadata: { cart: "SCO2W:2", hasFreight: "true" },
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
          sku: "SCO2W",
          name: "SCO Series — CO₂ Incubators — SCO2W (Water Jacket, 1.8 cu.ft, 115V)",
          quantity: 2,
          unitAmount: 418800,
        },
      ],
    });
    expect(order.shippingAddress).toMatchObject({ name: "Receiving Dock", address: { postal_code: "90001" } });
    expect(mailer.orderPaid).toHaveBeenCalledTimes(1);
    expect(mailer.orderPaid).toHaveBeenCalledWith(order);
    expect(mailer.orderPending).not.toHaveBeenCalled();
  });

  it("ignores a second delivery of the same event", async () => {
    await run(event("checkout.session.completed", "evt_1"));
    expect(await run(event("checkout.session.completed", "evt_1"))).toEqual({ handled: true });
    expect(mem.upsertCount()).toBe(1);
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
    expect(mem.orders.get("cs_test_1")!.items[0]).toMatchObject({ sku: "SCO2W", quantity: 2, unitAmount: 418800 });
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
          metadata: null,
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

  it("does not fail the webhook when an email cannot be sent", async () => {
    mailer.orderPaid.mockRejectedValue(new Error("email provider down"));
    await expect(run(event("checkout.session.completed", "evt_1"))).resolves.toEqual({ handled: true });
    expect(mem.orders.get("cs_test_1")!.status).toBe("paid");
  });

  it("lets Stripe retry when the order cannot be saved", async () => {
    mem.failNextUpsert();
    await expect(run(event("checkout.session.completed", "evt_1"))).rejects.toThrow("database unavailable");
    expect(mem.events.has("evt_1")).toBe(false);

    await run(event("checkout.session.completed", "evt_1"));
    expect(mem.orders.get("cs_test_1")!.status).toBe("paid");
    expect(mailer.orderPaid).toHaveBeenCalledTimes(1);
  });
});
