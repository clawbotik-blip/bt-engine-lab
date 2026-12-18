import { beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { ensureSecondSession, type SplitDeps } from "@/lib/server/split-flow";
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
  const deps: SplitDeps = { store: mem.store, stripe: fake.stripe, siteUrl: "https://shop.test" };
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
  return { mem, fake, deps, split, session };
}

describe("ensureSecondSession", () => {
  let ctx: Awaited<ReturnType<typeof heldFirstPayment>>;

  beforeEach(async () => {
    ctx = await heldFirstPayment();
  });

  it("opens payment 2 for the same buyer, taxed at the address given in payment 1", async () => {
    const result = await ensureSecondSession(ctx.session(), ctx.deps);

    expect(result?.url).toBe("https://checkout.stripe.test/c/cs_part2_1");
    expect(ctx.fake.api.customers.update).toHaveBeenCalledWith("cus_1", { shipping: SHIPPING });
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
});
