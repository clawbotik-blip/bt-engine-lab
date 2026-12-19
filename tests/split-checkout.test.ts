import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Purchasable } from "@/lib/purchasable";
import { getPurchasable } from "@/lib/purchasable";
import type { SplitRecord } from "@/lib/server/split-store";
import {
  FREIGHT_NOTICE,
  FREIGHT_SHIPPING_OPTION_NAME,
  SPLIT_PART1_SUBMIT_NOTICE,
  SPLIT_PART2_SUBMIT_NOTICE,
} from "@/lib/store-copy";

const configured = vi.hoisted(() => ({ db: {} as object | null, stripe: {} as object | null }));
vi.mock("@/lib/server/db", () => ({ getDb: () => configured.db }));
vi.mock("@/lib/server/stripe", () => ({ getStripe: () => configured.stripe, isLiveStripeKey: () => false }));

import {
  SPLIT_SECOND_SESSION_SECONDS,
  buildSplitPart1Params,
  buildSplitPart2Params,
  splitEnabled,
  splitItemsSummary,
} from "@/lib/server/split-checkout";

const SCO2W = getPurchasable("BTE-CLT-INC-0002")!;
const FREIGHT_ITEM: Purchasable = { ...SCO2W, shippingClass: "freight", shippingCents: undefined };
const OPTS = { siteUrl: "https://shop.test", priceMap: {}, parcelShippingCents: 2500 };
const HELD_AT = new Date("2026-12-18T20:00:00Z");

const SPLIT: SplitRecord = {
  id: "split_1",
  items: [{ sku: SCO2W.sku, name: "SCO2W incubator", quantity: 1, unitAmount: 418800 }],
  subtotal: 418800,
  firstCardCents: 250000,
  hasFreight: false,
  status: "first_held",
  stripeCustomerId: "cus_1",
  part1SessionId: "cs_1",
  part1PaymentId: "pi_1",
  part2SessionId: null,
  part2PaymentId: null,
  part2Url: null,
  heldAt: HELD_AT,
  alertedAt: null,
  payments: [],
  createdAt: HELD_AT,
  updatedAt: HELD_AT,
};

describe("splitEnabled", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    configured.db = {};
    configured.stripe = {};
  });

  it("is on only when the switch is exactly \"true\"", () => {
    expect(splitEnabled()).toBe(false);
    vi.stubEnv("SPLIT_PAYMENT_ENABLED", "1");
    expect(splitEnabled()).toBe(false);
    vi.stubEnv("SPLIT_PAYMENT_ENABLED", "true");
    expect(splitEnabled()).toBe(true);
  });

  it("is off without a database or without Stripe, whatever the switch says", () => {
    vi.stubEnv("SPLIT_PAYMENT_ENABLED", "true");
    configured.db = null;
    expect(splitEnabled()).toBe(false);
    configured.db = {};
    configured.stripe = null;
    expect(splitEnabled()).toBe(false);
  });
});

describe("splitItemsSummary", () => {
  it("lists each item with its quantity", () => {
    expect(
      splitItemsSummary([
        { sku: "A", name: "Incubator", quantity: 1, unitAmount: 1 },
        { sku: "B", name: "Rotor", quantity: 2, unitAmount: 1 },
      ]),
    ).toBe("Incubator × 1, Rotor × 2");
  });

  it("stops at a whole item when the list is long, and says how many are left out", () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ sku: `S${i}`, name: `Centrifuge model ${i}`, quantity: 1, unitAmount: 1 }));
    const summary = splitItemsSummary(items);
    expect(summary.length).toBeLessThanOrEqual(300);
    expect(summary).toMatch(/^Centrifuge model 0 × 1, .* and \d+ more$/);
    expect(summary).not.toMatch(/model \d+ ×? ?and/);
  });
});

describe("buildSplitPart1Params", () => {
  const params = buildSplitPart1Params(SPLIT, [{ item: SCO2W, quantity: 1 }], OPTS);

  it("charges the first card its share as one line, naming the items", () => {
    expect(params.line_items).toEqual([
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: 250000,
          tax_behavior: "exclusive",
          product_data: {
            name: "BT Engine Lab order — payment 1 of 2",
            description: "SCO2W incubator × 1",
            tax_code: "txcd_99999999",
          },
        },
      },
    ]);
  });

  it("holds the payment instead of charging it, and takes cards and Affirm only", () => {
    expect(params.allowed_payment_method_types).toEqual(["card", "affirm"]);
    expect(params.payment_intent_data).toEqual({ capture_method: "manual", metadata: { split: "split_1", part: "1" } });
  });

  it("never shows Link, so its bank payment cannot stand in for a card", () => {
    expect(params.wallet_options).toEqual({ link: { display: "never" } });
  });

  it("is marked as part 1 of a split and never as an ordinary order", () => {
    expect(params.metadata).toEqual({ split: "split_1", part: "1", hasFreight: "false" });
    expect(params.metadata).not.toHaveProperty("cart");
  });

  it("collects everything an ordinary checkout collects", () => {
    expect(params).toMatchObject({
      mode: "payment",
      customer_creation: "always",
      automatic_tax: { enabled: true },
      shipping_address_collection: { allowed_countries: ["US"] },
      billing_address_collection: "required",
      phone_number_collection: { enabled: true },
      tax_id_collection: { enabled: true },
      allow_promotion_codes: false,
      consent_collection: { terms_of_service: "required" },
    });
    expect(params.custom_text?.terms_of_service_acceptance).toEqual({
      message: expect.stringContaining("https://shop.test/legal/terms-of-sale"),
    });
  });

  it("charges the order's shipping on this payment", () => {
    expect(params.shipping_options).toEqual([
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: "Standard shipping",
          fixed_amount: { amount: 35000, currency: "usd" },
          tax_behavior: "exclusive",
        },
      },
    ]);
  });

  it("tells the buyer the card is only held, and sends them on to payment 2", () => {
    expect(params.custom_text?.submit).toEqual({ message: SPLIT_PART1_SUBMIT_NOTICE });
    expect(params.success_url).toBe("https://shop.test/checkout/split/continue?session_id={CHECKOUT_SESSION_ID}");
    expect(params.cancel_url).toBe("https://shop.test/checkout/cancel");
  });

  it("keeps freight billed separately for a freight order", () => {
    const freight = buildSplitPart1Params({ ...SPLIT, hasFreight: true }, [{ item: FREIGHT_ITEM, quantity: 1 }], OPTS);
    expect(freight.shipping_options?.[0].shipping_rate_data).toMatchObject({
      display_name: FREIGHT_SHIPPING_OPTION_NAME,
      fixed_amount: { amount: 0, currency: "usd" },
    });
    expect(freight.custom_text?.submit).toEqual({ message: `${SPLIT_PART1_SUBMIT_NOTICE} ${FREIGHT_NOTICE}` });
    expect(freight.metadata).toMatchObject({ hasFreight: "true" });
  });
});

describe("buildSplitPart2Params", () => {
  const params = buildSplitPart2Params(SPLIT, { siteUrl: "https://shop.test" });

  it("is exactly the second card's share for the same buyer, held, with no shipping and nothing to re-enter", () => {
    expect(params).toEqual({
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: 168800,
            tax_behavior: "exclusive",
            product_data: {
              name: "BT Engine Lab order — payment 2 of 2",
              description: "SCO2W incubator × 1",
              tax_code: "txcd_99999999",
            },
          },
        },
      ],
      customer: "cus_1",
      customer_update: { address: "auto", name: "auto" },
      automatic_tax: { enabled: true },
      billing_address_collection: "required",
      allow_promotion_codes: false,
      allowed_payment_method_types: ["card", "affirm"],
      wallet_options: { link: { display: "never" } },
      payment_intent_data: { capture_method: "manual", metadata: { split: "split_1", part: "2" } },
      custom_text: { submit: { message: SPLIT_PART2_SUBMIT_NOTICE } },
      metadata: { split: "split_1", part: "2", hasFreight: "false" },
      expires_at: HELD_AT.getTime() / 1000 + 31 * 60,
      success_url: "https://shop.test/checkout/success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "https://shop.test/checkout/split/split_1",
    });
    expect(SPLIT_SECOND_SESSION_SECONDS).toBe(31 * 60);
  });

  it("gives the payment no shipping address, which Stripe refuses on a page that calculates tax", () => {
    expect(params.payment_intent_data).not.toHaveProperty("shipping");
  });

  it("cannot be built before the first card is held", () => {
    expect(() => buildSplitPart2Params({ ...SPLIT, heldAt: null }, { siteUrl: "https://shop.test" })).toThrow();
    expect(() => buildSplitPart2Params({ ...SPLIT, stripeCustomerId: null }, { siteUrl: "https://shop.test" })).toThrow();
  });
});
