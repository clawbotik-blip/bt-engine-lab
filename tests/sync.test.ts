import { describe, expect, it } from "vitest";
import type { Purchasable } from "@/lib/purchasable";
import { planSync, pricesForMode } from "@/lib/stripe-sync";

describe("pricesForMode", () => {
  const file = { livemode: false, prices: { A: { priceId: "price_test", amount: 1000 } } };

  it("returns the synced prices when they were made in the same Stripe mode", () => {
    expect(pricesForMode(file, false)).toEqual(file.prices);
  });

  it("ignores prices synced in test mode when running with a live key", () => {
    expect(pricesForMode(file, true)).toEqual({});
  });

  it("treats an empty or malformed file as no synced prices", () => {
    expect(pricesForMode({}, false)).toEqual({});
    expect(pricesForMode(null, false)).toEqual({});
    expect(pricesForMode({ livemode: false }, false)).toEqual({});
    expect(pricesForMode({ livemode: false, prices: "nope" }, false)).toEqual({});
  });
});

const item = (sku: string, price: number): Purchasable => ({
  productId: "p",
  productSlug: "p",
  sku,
  name: `Item ${sku}`,
  price,
  currency: "usd",
  shippingClass: "freight",
});

describe("planSync", () => {
  it("creates a product and a price for a SKU Stripe has never seen", () => {
    const a = item("A", 1000);
    expect(planSync([a], [])).toEqual({
      createProducts: [a],
      createPrices: [{ sku: "A", amount: 1000 }],
      archivePrices: [],
      keep: {},
    });
  });

  it("keeps an active price whose amount matches the catalog", () => {
    const plan = planSync([item("A", 1000)], [{ sku: "A", productId: "prod_a", activePrices: [{ id: "price_1", unit_amount: 1000 }] }]);
    expect(plan).toEqual({
      createProducts: [],
      createPrices: [],
      archivePrices: [],
      keep: { A: { priceId: "price_1", amount: 1000 } },
    });
  });

  it("creates a new price and archives the old one when the amount changed", () => {
    const plan = planSync([item("A", 1200)], [{ sku: "A", productId: "prod_a", activePrices: [{ id: "price_old", unit_amount: 1000 }] }]);
    expect(plan).toEqual({
      createProducts: [],
      createPrices: [{ sku: "A", amount: 1200 }],
      archivePrices: ["price_old"],
      keep: {},
    });
  });

  it("keeps the matching price and archives the rest when several are active", () => {
    const plan = planSync(
      [item("A", 1000)],
      [
        {
          sku: "A",
          productId: "prod_a",
          activePrices: [
            { id: "price_old", unit_amount: 900 },
            { id: "price_ok", unit_amount: 1000 },
            { id: "price_dup", unit_amount: 1000 },
          ],
        },
      ],
    );
    expect(plan.keep).toEqual({ A: { priceId: "price_ok", amount: 1000 } });
    expect(plan.archivePrices).toEqual(["price_old", "price_dup"]);
    expect(plan.createPrices).toEqual([]);
  });

  it("creates a price for an existing product that has no active price", () => {
    const plan = planSync([item("A", 1000)], [{ sku: "A", productId: "prod_a", activePrices: [] }]);
    expect(plan.createProducts).toEqual([]);
    expect(plan.createPrices).toEqual([{ sku: "A", amount: 1000 }]);
  });

  it("leaves Stripe products alone when their SKU is no longer in the catalog", () => {
    const plan = planSync([], [{ sku: "GONE", productId: "prod_g", activePrices: [{ id: "price_g", unit_amount: 500 }] }]);
    expect(plan).toEqual({ createProducts: [], createPrices: [], archivePrices: [], keep: {} });
  });
});
