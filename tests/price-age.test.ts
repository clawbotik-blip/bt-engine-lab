import { describe, expect, it } from "vitest";
import { products, type Product } from "@/lib/products";
import { stalePrices } from "@/lib/price-age";

const base = products.find((p) => p.slug === "lw-scientific-zcc-06ad-02t3")!;
const priced = (over: Partial<Product>): Product => ({ ...base, purchaseMode: "both", price: 72500, ...over });
const today = new Date("2026-12-15T12:00:00Z");

describe("stalePrices", () => {
  it("passes a price checked within the limit", () => {
    expect(stalePrices([priced({ priceCheckedAt: "2026-09-16" })], today, 90)).toEqual([]);
  });

  it("lists a price checked longer ago than the limit", () => {
    expect(stalePrices([priced({ slug: "old", priceCheckedAt: "2026-09-15" })], today, 90)).toEqual([
      { slug: "old", checkedAt: "2026-09-15", ageDays: 91 },
    ]);
  });

  it("lists a buyable product with no check date or an unreadable one", () => {
    expect(stalePrices([priced({ slug: "none", priceCheckedAt: undefined })], today, 90)).toEqual([
      { slug: "none", checkedAt: null, ageDays: null },
    ]);
    expect(stalePrices([priced({ slug: "bad", priceCheckedAt: "last week" })], today, 90)).toEqual([
      { slug: "bad", checkedAt: "last week", ageDays: null },
    ]);
  });

  it("skips quote-only products", () => {
    expect(stalePrices([priced({ purchaseMode: "quote", priceCheckedAt: undefined })], today, 90)).toEqual([]);
  });

  it("finds only the incubators undated in the catalog today", () => {
    const stale = stalePrices(products, today, 90);
    expect(stale.map((s) => s.slug).sort()).toEqual([
      "sco-co2-incubators",
      "smi-microbiological-incubators",
      "sri-refrigerated-incubators",
    ]);
  });
});
