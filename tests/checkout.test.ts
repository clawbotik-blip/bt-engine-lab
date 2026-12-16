import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Purchasable } from "@/lib/purchasable";
import { getPurchasable } from "@/lib/purchasable";
import { FREIGHT_NOTICE, FREIGHT_SHIPPING_OPTION_NAME, NO_STRIPE_MESSAGE } from "@/lib/store-copy";

const stripeMock = vi.hoisted(() => ({
  client: null as null | { checkout: { sessions: { create: ReturnType<typeof vi.fn> } } },
}));

/** Stands in for lib/stripe-prices.json, so these tests do not depend on what was last synced. */
const pricesFile = vi.hoisted(() => ({
  livemode: false,
  prices: {} as Record<string, { priceId: string; amount: number }>,
}));

vi.mock("@/lib/stripe-prices.json", () => ({ default: pricesFile }));

vi.mock("@/lib/server/stripe", () => ({
  getStripe: () => stripeMock.client,
  isLiveStripeKey: () => false,
}));

import { buildSessionParams, checkCart, checkoutRequestSchema } from "@/lib/server/checkout";
import { POST } from "@/app/api/checkout/route";

const SCO2W = getPurchasable("BTE-CLT-INC-0002")!;
/** The catalog has no freight items today; this keeps the freight checkout path tested. */
const FREIGHT_ITEM: Purchasable = { ...SCO2W, shippingClass: "freight", shippingCents: undefined };
const QUOTE_ONLY = "BP-TPEX-100";
const OPTS = { siteUrl: "https://shop.test", priceMap: {}, parcelShippingCents: 2500 };

const PARCEL_ITEM: Purchasable = {
  productId: "p-1",
  productSlug: "kit",
  sku: "KIT-1",
  name: "Test Kit",
  price: 24900,
  currency: "usd",
  shippingClass: "parcel",
};

function post(body: unknown): Request {
  return new Request("http://localhost:3001/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("checkoutRequestSchema", () => {
  const valid = { items: [{ sku: "BTE-CLT-INC-0002", quantity: 1 }] };

  it("accepts a well-formed cart", () => {
    expect(checkoutRequestSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["an empty cart", { items: [] }],
    ["quantity zero", { items: [{ sku: "BTE-CLT-INC-0002", quantity: 0 }] }],
    ["a negative quantity", { items: [{ sku: "BTE-CLT-INC-0002", quantity: -1 }] }],
    ["a fractional quantity", { items: [{ sku: "BTE-CLT-INC-0002", quantity: 1.5 }] }],
    ["a quantity above 99", { items: [{ sku: "BTE-CLT-INC-0002", quantity: 100 }] }],
    ["a quantity sent as text", { items: [{ sku: "BTE-CLT-INC-0002", quantity: "2" }] }],
    ["a client-supplied price", { items: [{ sku: "BTE-CLT-INC-0002", quantity: 1, price: 1 }] }],
    ["an extra top-level field", { items: [{ sku: "BTE-CLT-INC-0002", quantity: 1 }], total: 1 }],
    ["an empty SKU", { items: [{ sku: "", quantity: 1 }] }],
    ["more than 50 lines", { items: Array.from({ length: 51 }, () => ({ sku: "BTE-CLT-INC-0002", quantity: 1 })) }],
    ["a missing items list", {}],
  ])("rejects %s", (_name, body) => {
    expect(checkoutRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe("checkCart", () => {
  it("names the SKUs that cannot be bought online", () => {
    expect(
      checkCart([
        { sku: QUOTE_ONLY, quantity: 1 },
        { sku: "BTE-CLT-INC-0002", quantity: 1 },
        { sku: "nope", quantity: 1 },
      ]),
    ).toEqual({ ok: false, invalidSkus: [QUOTE_ONLY, "nope"] });
  });

  it("merges duplicate SKUs into one line", () => {
    expect(
      checkCart([
        { sku: "BTE-CLT-INC-0002", quantity: 1 },
        { sku: "BTE-CLT-INC-0002", quantity: 2 },
      ]),
    ).toEqual({ ok: true, lines: [{ item: SCO2W, quantity: 3 }] });
  });

  it("rejects a SKU whose merged quantity exceeds 99", () => {
    expect(
      checkCart([
        { sku: "BTE-CLT-INC-0002", quantity: 60 },
        { sku: "BTE-CLT-INC-0002", quantity: 60 },
      ]),
    ).toEqual({ ok: false, invalidSkus: ["BTE-CLT-INC-0002"] });
  });
});

describe("buildSessionParams", () => {
  const params = buildSessionParams([{ item: FREIGHT_ITEM, quantity: 2 }], OPTS);

  it("prices the line from the catalog when there is no synced Stripe price", () => {
    expect(params.line_items).toEqual([
      {
        quantity: 2,
        price_data: {
          currency: "usd",
          unit_amount: 418800,
          tax_behavior: "exclusive",
          product_data: {
            name: SCO2W.name,
            tax_code: "txcd_99999999",
            metadata: { sku: "BTE-CLT-INC-0002" },
          },
        },
      },
    ]);
  });

  it("uses a synced Stripe price when its amount matches the catalog", () => {
    const withPrice = buildSessionParams([{ item: FREIGHT_ITEM, quantity: 2 }], {
      ...OPTS,
      priceMap: { [SCO2W.sku]: { priceId: "price_x", amount: 418800 } },
    });
    expect(withPrice.line_items).toEqual([{ price: "price_x", quantity: 2 }]);
  });

  it("ignores a synced Stripe price whose amount is stale", () => {
    const stale = buildSessionParams([{ item: SCO2W, quantity: 1 }], {
      ...OPTS,
      priceMap: { [SCO2W.sku]: { priceId: "price_old", amount: 400000 } },
    });
    expect(stale.line_items?.[0]).toMatchObject({ price_data: { unit_amount: 418800 } });
    expect(stale.line_items?.[0]).not.toHaveProperty("price");
  });

  it("sets the checkout options the store requires", () => {
    expect(params).toMatchObject({
      mode: "payment",
      customer_creation: "always",
      automatic_tax: { enabled: true },
      shipping_address_collection: { allowed_countries: ["US"] },
      billing_address_collection: "required",
      phone_number_collection: { enabled: true },
      tax_id_collection: { enabled: true },
      allow_promotion_codes: false,
      allowed_payment_method_types: ["card", "us_bank_account"],
      consent_collection: { terms_of_service: "required" },
      success_url: "https://shop.test/checkout/success?session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "https://shop.test/checkout/cancel",
      metadata: { cart: `${SCO2W.sku}:2`, hasFreight: "true" },
    });
  });

  it("offers a single zero-cost freight option and repeats the freight notice", () => {
    expect(params.shipping_options).toEqual([
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: FREIGHT_SHIPPING_OPTION_NAME,
          fixed_amount: { amount: 0, currency: "usd" },
          tax_behavior: "exclusive",
        },
      },
    ]);
    expect(params.custom_text?.submit).toEqual({ message: FREIGHT_NOTICE });
  });

  it("charges the flat parcel rate when nothing ships by freight", () => {
    const parcel = buildSessionParams([{ item: PARCEL_ITEM, quantity: 1 }], OPTS);
    expect(parcel.shipping_options).toEqual([
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: "Standard shipping",
          fixed_amount: { amount: 2500, currency: "usd" },
          tax_behavior: "exclusive",
        },
      },
    ]);
    expect(parcel.custom_text?.submit).toBeUndefined();
    expect(parcel.metadata).toMatchObject({ hasFreight: "false" });
  });

  it("charges a large incubator its own shipping rate for each unit", () => {
    expect(SCO2W.shippingCents).toBe(35000);
    const two = buildSessionParams([{ item: SCO2W, quantity: 2 }], OPTS);
    expect(two.shipping_options).toEqual([
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: "Standard shipping",
          fixed_amount: { amount: 70000, currency: "usd" },
          tax_behavior: "exclusive",
        },
      },
    ]);
    expect(two.custom_text?.submit).toBeUndefined();
  });

  it("adds the flat parcel rate once when the order also has ordinary parcel items", () => {
    const mixed = buildSessionParams(
      [
        { item: SCO2W, quantity: 1 },
        { item: PARCEL_ITEM, quantity: 3 },
      ],
      OPTS,
    );
    expect(mixed.shipping_options?.[0].shipping_rate_data?.fixed_amount?.amount).toBe(35000 + 2500);
  });

  it("charges nothing at checkout for shipping when the order has freight, whatever else is in it", () => {
    const withFreight = buildSessionParams(
      [
        { item: FREIGHT_ITEM, quantity: 1 },
        { item: SCO2W, quantity: 1 },
      ],
      OPTS,
    );
    expect(withFreight.shipping_options?.[0].shipping_rate_data?.fixed_amount?.amount).toBe(0);
  });

  it("treats a mixed cart as freight", () => {
    const mixed = buildSessionParams(
      [
        { item: PARCEL_ITEM, quantity: 1 },
        { item: FREIGHT_ITEM, quantity: 1 },
      ],
      OPTS,
    );
    expect(mixed.shipping_options).toHaveLength(1);
    expect(mixed.shipping_options?.[0].shipping_rate_data?.display_name).toBe(FREIGHT_SHIPPING_OPTION_NAME);
  });

  it("keeps the cart metadata within Stripe's 500 character limit", () => {
    const many = Array.from({ length: 50 }, (_, i) => ({
      item: { ...PARCEL_ITEM, sku: `A-VERY-LONG-SKU-NUMBER-${i}` },
      quantity: 99,
    }));
    const cart = buildSessionParams(many, OPTS).metadata?.cart as string;
    expect(cart.length).toBeLessThanOrEqual(500);
  });
});

describe("POST /api/checkout", () => {
  beforeEach(() => {
    stripeMock.client = {
      checkout: { sessions: { create: vi.fn().mockResolvedValue({ url: "https://checkout.stripe.test/c/pay" }) } },
    };
    pricesFile.livemode = false;
    pricesFile.prices = {};
    vi.unstubAllEnvs();
  });

  it("returns the Stripe Checkout URL for a valid cart", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test");
    const response = await POST(post({ items: [{ sku: "BTE-CLT-INC-0002", quantity: 2 }] }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://checkout.stripe.test/c/pay" });
    const create = stripeMock.client!.checkout.sessions.create;
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toEqual(buildSessionParams([{ item: SCO2W, quantity: 2 }], OPTS));
  });

  it("sends the synced Stripe price when one matches the catalog price", async () => {
    pricesFile.prices = { [SCO2W.sku]: { priceId: "price_test_sco2w", amount: SCO2W.price } };
    await POST(post({ items: [{ sku: SCO2W.sku, quantity: 1 }] }));
    const params = stripeMock.client!.checkout.sessions.create.mock.calls[0][0];
    expect(params.line_items).toEqual([{ price: "price_test_sco2w", quantity: 1 }]);
  });

  it("ignores synced prices made in the other Stripe mode", async () => {
    pricesFile.livemode = true;
    pricesFile.prices = { [SCO2W.sku]: { priceId: "price_live_sco2w", amount: SCO2W.price } };
    await POST(post({ items: [{ sku: SCO2W.sku, quantity: 1 }] }));
    const params = stripeMock.client!.checkout.sessions.create.mock.calls[0][0];
    expect(params.line_items[0].price).toBeUndefined();
    expect(params.line_items[0].price_data.unit_amount).toBe(SCO2W.price);
  });

  it("falls back to the request origin when no site URL is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    await POST(post({ items: [{ sku: "BTE-CLT-INC-0002", quantity: 1 }] }));
    const params = stripeMock.client!.checkout.sessions.create.mock.calls[0][0];
    expect(params.cancel_url).toBe("http://localhost:3001/checkout/cancel");
  });

  it("rejects a quote-only SKU without creating a session", async () => {
    const response = await POST(post({ items: [{ sku: QUOTE_ONLY, quantity: 1 }] }));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ invalidSkus: [QUOTE_ONLY] });
    expect(stripeMock.client!.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("rejects a request that carries its own price", async () => {
    const response = await POST(post({ items: [{ sku: "BTE-CLT-INC-0002", quantity: 1, price: 1 }] }));
    expect(response.status).toBe(400);
    expect(stripeMock.client!.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("rejects a body that is not JSON", async () => {
    const response = await POST(post("not json"));
    expect(response.status).toBe(400);
  });

  it("rejects tampering even when Stripe is not configured", async () => {
    stripeMock.client = null;
    const response = await POST(post({ items: [{ sku: QUOTE_ONLY, quantity: 1 }] }));
    expect(response.status).toBe(400);
  });

  it("says checkout is unavailable when Stripe is not configured", async () => {
    stripeMock.client = null;
    const response = await POST(post({ items: [{ sku: "BTE-CLT-INC-0002", quantity: 1 }] }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: NO_STRIPE_MESSAGE });
  });

  it("hides Stripe's error details from the browser", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stripeMock.client!.checkout.sessions.create.mockRejectedValue(new Error("secret detail sk_test_123"));
    const response = await POST(post({ items: [{ sku: "BTE-CLT-INC-0002", quantity: 1 }] }));
    expect(response.status).toBe(502);
    expect(JSON.stringify(await response.json())).not.toContain("secret detail");
  });

  it("fails cleanly when Stripe returns a session without a URL", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stripeMock.client!.checkout.sessions.create.mockResolvedValue({ url: null });
    const response = await POST(post({ items: [{ sku: "BTE-CLT-INC-0002", quantity: 1 }] }));
    expect(response.status).toBe(502);
  });
});
