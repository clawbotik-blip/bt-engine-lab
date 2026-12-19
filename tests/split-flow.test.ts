import { beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import type { Mailer } from "@/lib/server/email";
import { cancelSplit, ensureSecondSession, handleSplitEvent, type SplitDeps, type SplitEventDeps } from "@/lib/server/split-flow";
import { memoryOrderStore } from "./stubs/order-memory";
import { memorySplitStore } from "./stubs/split-memory";
import { fakeSplitStripe } from "./stubs/split-stripe";

const HELD_AT = new Date("2026-12-18T20:00:00Z");
const SHIPPING = {
  name: "Receiving Dock",
  address: { line1: "1 Lab Way", line2: null, city: "LA", state: "CA", postal_code: "90001", country: "US" },
};

/** A split whose first payment page has just been completed with a held card. */
async function heldFirstPayment() {
  const mem = memorySplitStore(() => HELD_AT);
  const fake = fakeSplitStripe();
  const split = await mem.store.create({
    items: [{ sku: "BTE-CLT-INC-0002", name: "SCO2W incubator", quantity: 1, unitAmount: 418800 }],
    subtotal: 418800,
    firstCardCents: 250000,
    hasFreight: false,
  });
  await mem.store.setPart1Session(split.id, "cs_part1");
  fake.addIntent("pi_1", 274469, { brand: "visa", last4: "4242" });
  const clock = { now: HELD_AT };
  const deps: SplitDeps = { store: mem.store, stripe: fake.stripe, siteUrl: "https://shop.test", now: () => clock.now };
  const session = (overrides: Record<string, unknown> = {}) =>
    ({
      id: "cs_part1",
      object: "checkout.session",
      status: "complete",
      payment_intent: "pi_1",
      customer: "cus_1",
      currency: "usd",
      amount_subtotal: 250000,
      amount_total: 274469,
      total_details: { amount_tax: 21969, amount_shipping: 2500, amount_discount: 0 },
      customer_details: { email: "buyer@lab.test", name: "Dr. Buyer", phone: "+13105550100" },
      collected_information: { shipping_details: SHIPPING },
      metadata: { split: split.id, part: "1", hasFreight: "false" },
      ...overrides,
    }) as unknown as Stripe.Checkout.Session;
  const minutesLater = (minutes: number) => {
    clock.now = new Date(HELD_AT.getTime() + minutes * 60_000);
  };
  return { mem, fake, deps, split, session, minutesLater };
}

describe("ensureSecondSession", () => {
  let ctx: Awaited<ReturnType<typeof heldFirstPayment>>;

  beforeEach(async () => {
    ctx = await heldFirstPayment();
  });

  it("opens payment 2 for the same buyer, taxed at the address given in payment 1", async () => {
    const result = await ensureSecondSession(ctx.session(), ctx.deps);

    expect(result?.url).toBe("https://checkout.stripe.test/c/cs_part2_1");
    // Stripe is sent only the address fields that have a value.
    expect(ctx.fake.api.customers.update).toHaveBeenCalledWith("cus_1", {
      shipping: {
        name: "Receiving Dock",
        address: { line1: "1 Lab Way", city: "LA", state: "CA", postal_code: "90001", country: "US" },
      },
    });
    expect(ctx.fake.api.customers.update.mock.invocationCallOrder[0]).toBeLessThan(
      ctx.fake.api.checkout.sessions.create.mock.invocationCallOrder[0],
    );

    const [params, options] = ctx.fake.api.checkout.sessions.create.mock.calls[0];
    expect(options).toEqual({ idempotencyKey: `split-${ctx.split.id}-part2` });
    expect(params).toMatchObject({
      customer: "cus_1",
      metadata: { split: ctx.split.id, part: "2" },
      expires_at: HELD_AT.getTime() / 1000 + 31 * 60,
      cancel_url: `https://shop.test/checkout/split/${ctx.split.id}`,
    });
    expect((params.line_items as { price_data: { unit_amount: number } }[])[0].price_data.unit_amount).toBe(168800);

    expect(await ctx.mem.store.get(ctx.split.id)).toMatchObject({
      status: "first_held",
      stripeCustomerId: "cus_1",
      part1PaymentId: "pi_1",
      part2SessionId: "cs_part2_1",
      part2Url: "https://checkout.stripe.test/c/cs_part2_1",
    });
  });

  it("gives a buyer who reloads, or the webhook arriving later, the same payment 2 page", async () => {
    const first = await ensureSecondSession(ctx.session(), ctx.deps);
    const again = await ensureSecondSession(ctx.session(), ctx.deps);
    expect(again?.url).toBe(first?.url);
    expect(ctx.fake.api.checkout.sessions.create).toHaveBeenCalledTimes(1);
    expect(ctx.fake.sessions.size).toBe(1);
  });

  it("makes one payment 2 page when the redirect and the webhook arrive together", async () => {
    const [a, b] = await Promise.all([ensureSecondSession(ctx.session(), ctx.deps), ensureSecondSession(ctx.session(), ctx.deps)]);
    expect(a?.url).toBe(b?.url);
    expect(ctx.fake.sessions.size).toBe(1);
    const expiries = ctx.fake.api.checkout.sessions.create.mock.calls.map(([params]) => params.expires_at);
    expect(new Set(expiries).size).toBe(1);
  });

  it.each([
    ["an ordinary order's session", { metadata: { cart: "BTE-CLT-INC-0002:1", hasFreight: "false" } }],
    ["a payment 2 session", { metadata: { split: "split_1", part: "2" } }],
    ["a session that was not completed", { status: "open" }],
    ["a split that does not exist", { metadata: { split: "split_404", part: "1" } }],
    ["a different session than the one this split started with", { id: "cs_someone_else" }],
    ["a session with no payment", { payment_intent: null }],
  ])("opens nothing for %s", async (_name, overrides) => {
    expect(await ensureSecondSession(ctx.session(overrides), ctx.deps)).toBeNull();
    expect(ctx.fake.api.checkout.sessions.create).not.toHaveBeenCalled();
    expect((await ctx.mem.store.get(ctx.split.id))?.status).toBe("started");
  });

  it.each(["succeeded", "requires_payment_method", "canceled"])(
    "opens nothing when the first payment is %s rather than held",
    async (status) => {
      ctx.fake.intents.get("pi_1")!.status = status;
      expect(await ensureSecondSession(ctx.session(), ctx.deps)).toBeNull();
      expect(ctx.fake.api.checkout.sessions.create).not.toHaveBeenCalled();
    },
  );

  it.each(["paid", "cancelled"] as const)("opens nothing for a split that is already %s", async (status) => {
    await ensureSecondSession(ctx.session(), ctx.deps);
    await ctx.mem.store.transition(ctx.split.id, ["first_held"], status);
    ctx.fake.api.checkout.sessions.create.mockClear();
    expect(await ensureSecondSession(ctx.session(), ctx.deps)).toBeNull();
    expect(ctx.fake.api.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("does not hold a split that was cancelled before the first payment was confirmed", async () => {
    await ctx.mem.store.transition(ctx.split.id, ["started"], "cancelled");
    expect(await ensureSecondSession(ctx.session(), ctx.deps)).toBeNull();
    expect(ctx.fake.api.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("lets a Stripe failure surface so the caller can retry", async () => {
    vi.mocked(ctx.fake.api.checkout.sessions.create).mockRejectedValueOnce(new Error("stripe down"));
    await expect(ensureSecondSession(ctx.session(), ctx.deps)).rejects.toThrow("stripe down");
    const retry = await ensureSecondSession(ctx.session(), ctx.deps);
    expect(retry?.url).toBe("https://checkout.stripe.test/c/cs_part2_1");
  });

  it("can still open payment 2 minutes later, after Stripe failed at first", async () => {
    const create = vi.mocked(ctx.fake.api.checkout.sessions.create);
    create.mockRejectedValueOnce(new Error("stripe down"));
    await expect(ensureSecondSession(ctx.session(), ctx.deps)).rejects.toThrow("stripe down");

    ctx.minutesLater(5);
    const retry = await ensureSecondSession(ctx.session(), ctx.deps);
    expect(retry?.url).toBe("https://checkout.stripe.test/c/cs_part2_1");

    // Stripe refuses a page that expires less than 30 minutes after it is
    // made, and replays a failure for a repeated key: both must be fresh.
    const [, [params, options]] = create.mock.calls as unknown as [unknown, [{ expires_at: number }, { idempotencyKey: string }]];
    const nowSeconds = HELD_AT.getTime() / 1000 + 5 * 60;
    expect(params.expires_at).toBeGreaterThanOrEqual(nowSeconds + 30 * 60 + 30);
    expect(params.expires_at).toBeLessThanOrEqual(nowSeconds + 33 * 60);
    expect(options.idempotencyKey).not.toBe((create.mock.calls[0][1] as { idempotencyKey: string }).idempotencyKey);
  });

  it("keeps the first payment 2 page if two were opened, and closes the other", async () => {
    const create = vi.mocked(ctx.fake.api.checkout.sessions.create);
    const real = create.getMockImplementation() as unknown as (params: unknown, options: unknown) => Promise<never>;
    create.mockImplementationOnce(async (params, options) => {
      // Another caller gets its page saved while this one is still asking Stripe.
      ctx.fake.addSession({ id: "cs_other", status: "open" });
      await ctx.mem.store.setPart2Session(ctx.split.id, { sessionId: "cs_other", url: "https://checkout.stripe.test/c/cs_other" });
      return real(params, options);
    });

    const result = await ensureSecondSession(ctx.session(), ctx.deps);

    expect(result?.url).toBe("https://checkout.stripe.test/c/cs_other");
    expect((await ctx.mem.store.get(ctx.split.id))?.part2SessionId).toBe("cs_other");
    expect(ctx.fake.sessions.get("cs_part2_2")?.status).toBe("expired");
  });

  it("releases the first card rather than send the buyer to a payment 2 page that has expired", async () => {
    const first = await ensureSecondSession(ctx.session(), ctx.deps);
    ctx.fake.sessions.get(first!.split.part2SessionId!)!.status = "expired";

    expect(await ensureSecondSession(ctx.session(), ctx.deps)).toBeNull();
    expect((await ctx.mem.store.get(ctx.split.id))?.status).toBe("cancelled");
    expect(ctx.fake.intents.get("pi_1")?.status).toBe("canceled");
  });

  it("sends a buyer whose second card is already approved to the confirmation, not back to pay again", async () => {
    const first = await ensureSecondSession(ctx.session(), ctx.deps);
    ctx.fake.sessions.get(first!.split.part2SessionId!)!.status = "complete";

    const again = await ensureSecondSession(ctx.session(), ctx.deps);
    expect(again?.url).toBe(`https://shop.test/checkout/success?session_id=${first!.split.part2SessionId}`);
    expect(ctx.fake.intents.get("pi_1")?.status).toBe("requires_capture");
  });
});

function spyMailer() {
  return {
    orderPaid: vi.fn<Mailer["orderPaid"]>().mockResolvedValue(undefined),
    orderPending: vi.fn<Mailer["orderPending"]>().mockResolvedValue(undefined),
    orderFailed: vi.fn<Mailer["orderFailed"]>().mockResolvedValue(undefined),
    splitNeedsAttention: vi.fn<Mailer["splitNeedsAttention"]>().mockResolvedValue(undefined),
  };
}

function event(type: string, id: string, object: unknown): Stripe.Event {
  return { id, type, data: { object } } as unknown as Stripe.Event;
}

/** A split with the first card held and the second payment page just completed with a held card. */
async function bothCardsHeld() {
  const base = await heldFirstPayment();
  const orders = memoryOrderStore();
  const mailer = spyMailer();
  const deps: SplitEventDeps = { ...base.deps, orders: orders.store, mailer };

  base.fake.addSession(base.session() as unknown as { id: string });
  const second = await ensureSecondSession(base.session(), deps);
  const part2Id = second!.split.part2SessionId!;
  base.fake.addIntent("pi_2", 183486, { brand: "mastercard", last4: "4444" });

  const part2 = (overrides: Record<string, unknown> = {}) => ({
    id: part2Id,
    object: "checkout.session",
    status: "complete",
    payment_intent: "pi_2",
    customer: "cus_1",
    currency: "usd",
    amount_subtotal: 168800,
    amount_total: 183486,
    total_details: { amount_tax: 14686, amount_shipping: 0, amount_discount: 0 },
    customer_details: { email: "buyer@lab.test", name: "Card Two Holder", phone: null },
    metadata: { split: base.split.id, part: "2", hasFreight: "false" },
    ...overrides,
  });
  const statusOf = (id: string) => base.fake.intents.get(id)!.status;
  const row = async () => (await base.mem.store.get(base.split.id))!;
  return { ...base, deps, orders, mailer, part2, part2Id, statusOf, row };
}

describe("handleSplitEvent", () => {
  let ctx: Awaited<ReturnType<typeof bothCardsHeld>>;

  beforeEach(async () => {
    ctx = await bothCardsHeld();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("ignores events that are not about a split", async () => {
    const ordinary = event("checkout.session.completed", "evt_o", { id: "cs_x", metadata: { cart: "A:1" } });
    expect(await handleSplitEvent(ordinary, ctx.deps)).toEqual({ handled: false });
    const other = event("payment_intent.succeeded", "evt_p", { id: "pi_1", metadata: { split: ctx.split.id, part: "1" } });
    expect(await handleSplitEvent(other, ctx.deps)).toEqual({ handled: false });
  });

  describe("when payment 1 completes", () => {
    it("opens payment 2 without recording an order, charging a card or sending an email", async () => {
      const fresh = await heldFirstPayment();
      const orders = memoryOrderStore();
      const mailer = spyMailer();
      const result = await handleSplitEvent(event("checkout.session.completed", "evt_1", fresh.session()), {
        ...fresh.deps,
        orders: orders.store,
        mailer,
      });
      expect(result).toEqual({ handled: true });
      expect((await fresh.mem.store.get(fresh.split.id))?.part2Url).toBeTruthy();
      expect(orders.orders.size).toBe(0);
      expect(fresh.fake.intents.get("pi_1")!.status).toBe("requires_capture");
      expect(mailer.orderPaid).not.toHaveBeenCalled();
    });

    it("does nothing when it arrives after the order is already paid", async () => {
      await handleSplitEvent(event("checkout.session.completed", "evt_2", ctx.part2()), ctx.deps);
      const create = vi.mocked(ctx.fake.api.checkout.sessions.create);
      create.mockClear();
      await handleSplitEvent(event("checkout.session.completed", "evt_1_late", ctx.session()), ctx.deps);
      expect(create).not.toHaveBeenCalled();
      expect(ctx.orders.orders.size).toBe(1);
      expect(ctx.mailer.orderPaid).toHaveBeenCalledTimes(1);
    });

    it("gives up and releases the first card when payment 2 still cannot be opened ten minutes on", async () => {
      const fresh = await heldFirstPayment();
      const deps: SplitEventDeps = { ...fresh.deps, orders: ctx.orders.store, mailer: ctx.mailer };
      vi.mocked(fresh.fake.api.checkout.sessions.create).mockRejectedValue(new Error("stripe refuses"));
      const evt = event("checkout.session.completed", "evt_1", fresh.session());

      // Soon after the hold Stripe is asked to deliver again.
      await expect(handleSplitEvent(evt, deps)).rejects.toThrow("stripe refuses");
      expect(fresh.fake.intents.get("pi_1")?.status).toBe("requires_capture");

      fresh.minutesLater(11);
      expect(await handleSplitEvent(evt, deps)).toEqual({ handled: true });
      expect(fresh.fake.intents.get("pi_1")?.status).toBe("canceled");
      expect((await fresh.mem.store.get(fresh.split.id))?.status).toBe("cancelled");
    });

    it("releases the first card if the split was cancelled before the payment was confirmed", async () => {
      const fresh = await heldFirstPayment();
      await fresh.mem.store.transition(fresh.split.id, ["started"], "cancelled");
      await handleSplitEvent(event("checkout.session.completed", "evt_1", fresh.session()), {
        ...fresh.deps,
        orders: memoryOrderStore().store,
        mailer: spyMailer(),
      });
      expect(fresh.fake.intents.get("pi_1")!.status).toBe("canceled");
    });
  });

  describe("when payment 2 completes", () => {
    it("charges both cards and records one order with both payments", async () => {
      const result = await handleSplitEvent(event("checkout.session.completed", "evt_2", ctx.part2()), ctx.deps);

      expect(result).toEqual({ handled: true });
      expect(ctx.statusOf("pi_1")).toBe("succeeded");
      expect(ctx.statusOf("pi_2")).toBe("succeeded");
      expect(ctx.orders.orders.size).toBe(1);
      expect(ctx.orders.orders.get(ctx.part2Id)).toMatchObject({
        stripeSessionId: ctx.part2Id,
        stripeCustomerId: "cus_1",
        email: "buyer@lab.test",
        customerName: "Dr. Buyer",
        phone: "+13105550100",
        items: [{ sku: "BTE-CLT-INC-0002", name: "SCO2W incubator", quantity: 1, unitAmount: 418800 }],
        subtotal: 418800,
        shipping: 2500,
        tax: 36655,
        total: 457955,
        currency: "usd",
        shippingAddress: SHIPPING,
        hasFreight: false,
        status: "paid",
      });
      // The orders table keeps no per-card payments; they live on the split
      // and are handed to the email with the order.
      const payments = [
        { sessionId: "cs_part1", paymentIntentId: "pi_1", amount: 274469, brand: "visa", last4: "4242" },
        { sessionId: ctx.part2Id, paymentIntentId: "pi_2", amount: 183486, brand: "mastercard", last4: "4444" },
      ];
      expect((await ctx.row()).payments).toEqual(payments);
      expect(ctx.mailer.orderPaid).toHaveBeenCalledTimes(1);
      expect(ctx.mailer.orderPaid.mock.calls[0][0]).toMatchObject({ total: 457955, payments });
      expect(ctx.mailer.splitNeedsAttention).not.toHaveBeenCalled();
      expect(await ctx.row()).toMatchObject({ status: "paid", part2PaymentId: "pi_2" });
    });

    it("records a payment made with Affirm as Affirm, with no card number", async () => {
      ctx.fake.addIntent("pi_2", 183486, "affirm");
      await handleSplitEvent(event("checkout.session.completed", "evt_2", ctx.part2()), ctx.deps);

      expect(ctx.statusOf("pi_1")).toBe("succeeded");
      expect(ctx.statusOf("pi_2")).toBe("succeeded");
      expect((await ctx.row()).payments).toMatchObject([
        { paymentIntentId: "pi_1", brand: "visa", last4: "4242" },
        { paymentIntentId: "pi_2", brand: "affirm", last4: null },
      ]);
    });

    it("stays one order, one email and one charge per card when Stripe delivers the event again", async () => {
      const evt = event("checkout.session.completed", "evt_2", ctx.part2());
      await handleSplitEvent(evt, ctx.deps);
      await handleSplitEvent(evt, ctx.deps);
      await handleSplitEvent(event("checkout.session.completed", "evt_2b", ctx.part2()), ctx.deps);
      expect(ctx.orders.orders.size).toBe(1);
      expect(ctx.mailer.orderPaid).toHaveBeenCalledTimes(1);
      expect(ctx.fake.api.paymentIntents.capture).toHaveBeenCalledTimes(2);
    });

    it("sends the order email on a later delivery if it could not be sent the first time", async () => {
      ctx.mailer.orderPaid.mockRejectedValueOnce(new Error("email down"));
      const evt = event("checkout.session.completed", "evt_2", ctx.part2());
      await expect(handleSplitEvent(evt, ctx.deps)).rejects.toThrow("email down");
      await handleSplitEvent(evt, ctx.deps);
      expect(ctx.mailer.orderPaid).toHaveBeenCalledTimes(2);
      expect(ctx.mailer.orderPaid.mock.calls[1][0].payments).toHaveLength(2);
      expect(ctx.orders.orders.size).toBe(1);
      expect((await ctx.row()).status).toBe("paid");
    });

    it("charges nobody and raises no alarm when the first capture fails: Stripe will retry", async () => {
      ctx.fake.failCaptureOf("pi_1");
      const evt = event("checkout.session.completed", "evt_2", ctx.part2());
      await expect(handleSplitEvent(evt, ctx.deps)).rejects.toThrow();
      expect(ctx.statusOf("pi_1")).toBe("requires_capture");
      expect(ctx.statusOf("pi_2")).toBe("requires_capture");
      expect(ctx.orders.orders.size).toBe(0);
      expect(ctx.mailer.splitNeedsAttention).not.toHaveBeenCalled();
    });

    it("alerts the owner once when one card is charged and the other cannot be, then finishes when it can", async () => {
      ctx.fake.failCaptureOf("pi_2");
      const evt = event("checkout.session.completed", "evt_2", ctx.part2());
      await expect(handleSplitEvent(evt, ctx.deps)).rejects.toThrow();
      await expect(handleSplitEvent(evt, ctx.deps)).rejects.toThrow();

      expect(ctx.statusOf("pi_1")).toBe("succeeded");
      expect(ctx.statusOf("pi_2")).toBe("requires_capture");
      expect(ctx.orders.orders.size).toBe(0);
      expect(ctx.mailer.orderPaid).not.toHaveBeenCalled();
      expect(ctx.mailer.splitNeedsAttention).toHaveBeenCalledTimes(1);
      expect(ctx.mailer.splitNeedsAttention.mock.calls[0][0]).toMatchObject({
        id: ctx.split.id,
        part1PaymentId: "pi_1",
        part2PaymentId: "pi_2",
      });

      ctx.fake.allowCaptureOf("pi_2");
      await handleSplitEvent(evt, ctx.deps);
      expect(ctx.statusOf("pi_2")).toBe("succeeded");
      expect(ctx.orders.orders.size).toBe(1);
      expect(ctx.mailer.orderPaid).toHaveBeenCalledTimes(1);
      expect(ctx.fake.api.paymentIntents.capture.mock.calls.filter(([id]) => id === "pi_1")).toHaveLength(1);
    });

    it("alerts the owner on a later delivery if the alert could not be sent the first time", async () => {
      ctx.fake.failCaptureOf("pi_2");
      ctx.mailer.splitNeedsAttention.mockRejectedValueOnce(new Error("email down"));
      const evt = event("checkout.session.completed", "evt_2", ctx.part2());

      await expect(handleSplitEvent(evt, ctx.deps)).rejects.toThrow();
      await expect(handleSplitEvent(evt, ctx.deps)).rejects.toThrow();
      await expect(handleSplitEvent(evt, ctx.deps)).rejects.toThrow();

      // Failed once, sent once, and not sent a third time.
      expect(ctx.mailer.splitNeedsAttention).toHaveBeenCalledTimes(2);
    });

    it("charges neither card when the buyer cancelled in another tab and then paid", async () => {
      await ctx.fake.api.paymentIntents.cancel("pi_1");
      await handleSplitEvent(event("checkout.session.completed", "evt_2", ctx.part2()), ctx.deps);
      expect(ctx.statusOf("pi_1")).toBe("canceled");
      expect(ctx.statusOf("pi_2")).toBe("canceled");
      expect(ctx.fake.api.paymentIntents.capture).not.toHaveBeenCalled();
      expect(ctx.orders.orders.size).toBe(0);
      expect(ctx.mailer.orderPaid).not.toHaveBeenCalled();
      expect(ctx.mailer.splitNeedsAttention).toHaveBeenCalledTimes(1);
      expect((await ctx.row()).status).toBe("cancelled");
    });

    it("releases the second card when the split had already been cancelled", async () => {
      await ctx.mem.store.transition(ctx.split.id, ["first_held"], "cancelled");
      await ctx.fake.api.paymentIntents.cancel("pi_1");
      await handleSplitEvent(event("checkout.session.completed", "evt_2", ctx.part2()), ctx.deps);
      expect(ctx.statusOf("pi_2")).toBe("canceled");
      expect(ctx.orders.orders.size).toBe(0);
    });

    it("does not act on a payment 2 session that is not this split's", async () => {
      const result = await handleSplitEvent(event("checkout.session.completed", "evt_2", ctx.part2({ id: "cs_forged" })), ctx.deps);
      expect(result).toEqual({ handled: false });
      expect(ctx.fake.api.paymentIntents.capture).not.toHaveBeenCalled();
      expect(ctx.orders.orders.size).toBe(0);
    });
  });

  describe("when payment 2 expires unpaid", () => {
    it("releases the first card and records no order", async () => {
      const evt = event("checkout.session.expired", "evt_x", ctx.part2({ status: "expired", payment_intent: null }));
      expect(await handleSplitEvent(evt, ctx.deps)).toEqual({ handled: true });
      expect(ctx.statusOf("pi_1")).toBe("canceled");
      expect((await ctx.row()).status).toBe("cancelled");
      expect(ctx.orders.orders.size).toBe(0);
      expect(ctx.mailer.orderPaid).not.toHaveBeenCalled();
    });

    it("releases only once when the event is delivered twice", async () => {
      const evt = event("checkout.session.expired", "evt_x", ctx.part2({ status: "expired", payment_intent: null }));
      await handleSplitEvent(evt, ctx.deps);
      await handleSplitEvent(evt, ctx.deps);
      expect(ctx.fake.api.paymentIntents.cancel).toHaveBeenCalledTimes(1);
    });

    it("tries the release again on redelivery if Stripe failed the first time", async () => {
      vi.mocked(ctx.fake.api.paymentIntents.cancel).mockRejectedValueOnce(new Error("stripe down"));
      const evt = event("checkout.session.expired", "evt_x", ctx.part2({ status: "expired", payment_intent: null }));
      await expect(handleSplitEvent(evt, ctx.deps)).rejects.toThrow("stripe down");
      await handleSplitEvent(evt, ctx.deps);
      expect(ctx.statusOf("pi_1")).toBe("canceled");
    });

    it("succeeds when the buyer's cancel released the hold a moment earlier", async () => {
      // The cancel button and this event race: both read the payment as held,
      // the button cancels first, and Stripe then refuses the second cancel.
      vi.mocked(ctx.fake.api.paymentIntents.cancel).mockImplementationOnce(async (id: string) => {
        ctx.fake.intents.get(id)!.status = "canceled";
        throw new Error("You cannot cancel this PaymentIntent because it has a status of canceled.");
      });
      const evt = event("checkout.session.expired", "evt_x", ctx.part2({ status: "expired", payment_intent: null }));
      expect(await handleSplitEvent(evt, ctx.deps)).toEqual({ handled: true });
      expect(ctx.statusOf("pi_1")).toBe("canceled");
      expect((await ctx.row()).status).toBe("cancelled");
    });

    it("leaves a paid order alone", async () => {
      await handleSplitEvent(event("checkout.session.completed", "evt_2", ctx.part2()), ctx.deps);
      await handleSplitEvent(event("checkout.session.expired", "evt_x", ctx.part2({ status: "expired" })), ctx.deps);
      expect(ctx.statusOf("pi_1")).toBe("succeeded");
      expect((await ctx.row()).status).toBe("paid");
    });
  });

  it("closes a split whose first payment page expired unused", async () => {
    const fresh = await heldFirstPayment();
    const evt = event("checkout.session.expired", "evt_x1", fresh.session({ status: "expired", payment_intent: null }));
    await handleSplitEvent(evt, { ...fresh.deps, orders: memoryOrderStore().store, mailer: spyMailer() });
    expect((await fresh.mem.store.get(fresh.split.id))?.status).toBe("cancelled");
  });
});

describe("cancelSplit", () => {
  let ctx: Awaited<ReturnType<typeof bothCardsHeld>>;

  beforeEach(async () => {
    ctx = await bothCardsHeld();
  });

  it("closes the second payment page and releases the first card at once", async () => {
    expect(await cancelSplit(ctx.split.id, ctx.deps)).toBe(true);
    expect(ctx.statusOf("pi_1")).toBe("canceled");
    expect(ctx.fake.sessions.get(ctx.part2Id)!.status).toBe("expired");
    expect((await ctx.row()).status).toBe("cancelled");
  });

  it("is harmless to repeat, and for a split that does not exist", async () => {
    await cancelSplit(ctx.split.id, ctx.deps);
    expect(await cancelSplit(ctx.split.id, ctx.deps)).toBe(true);
    expect(await cancelSplit("split_404", ctx.deps)).toBe(true);
    expect(ctx.fake.api.paymentIntents.cancel).toHaveBeenCalledTimes(1);
  });

  it("refuses, and releases nothing, once the second card has been approved", async () => {
    ctx.fake.sessions.get(ctx.part2Id)!.status = "complete";
    expect(await cancelSplit(ctx.split.id, ctx.deps)).toBe(false);
    expect(ctx.statusOf("pi_1")).toBe("requires_capture");
    expect((await ctx.row()).status).toBe("first_held");
  });

  it("refuses for an order that is already paid", async () => {
    await handleSplitEvent(event("checkout.session.completed", "evt_2", ctx.part2()), ctx.deps);
    expect(await cancelSplit(ctx.split.id, ctx.deps)).toBe(false);
    expect(ctx.statusOf("pi_1")).toBe("succeeded");
  });
});
