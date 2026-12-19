import { describe, expect, it } from "vitest";
import {
  AFFIRM_MAX_CENTS,
  AFFIRM_MIN_CENTS,
  affirmAmountFor,
  affirmCartAmount,
  affirmMessageAmount,
} from "@/lib/affirm-messaging";
import { getProductBySlug, products, type Product } from "@/lib/products";
import { isBuyable, purchasablesFor } from "@/lib/purchasable";

function productBySlug(slug: string): Product {
  const product = getProductBySlug(slug);
  if (!product) throw new Error(`missing product ${slug}`);
  return product;
}

describe("affirmAmountFor", () => {
  it("is the lowest price, the one the page shows", () => {
    expect(affirmAmountFor([418800, 175000, 633300])).toBe(175000);
  });

  it("is nothing when there is no price", () => {
    expect(affirmAmountFor([])).toBeNull();
  });

  it("covers $50 to $30,000, the range Affirm finances on this account", () => {
    expect(AFFIRM_MIN_CENTS).toBe(5000);
    expect(AFFIRM_MAX_CENTS).toBe(3000000);
    expect(affirmAmountFor([4999])).toBeNull();
    expect(affirmAmountFor([5000])).toBe(5000);
    expect(affirmAmountFor([3000000])).toBe(3000000);
    expect(affirmAmountFor([3000001])).toBeNull();
  });

  it("is nothing when the price shown is out of range, even if a dearer model is in range", () => {
    expect(affirmAmountFor([4000, 9000])).toBeNull();
  });
});

describe("affirmMessageAmount", () => {
  it("is the price of a product sold as one item", () => {
    expect(affirmMessageAmount(productBySlug("lw-scientific-biovid-4k"))).toBe(175000);
  });

  it("is the lowest model's price for a product with several models", () => {
    const product = productBySlug("sco-co2-incubators");
    const lowest = Math.min(...purchasablesFor(product).map((item) => item.price));
    expect(purchasablesFor(product).length).toBeGreaterThan(1);
    expect(affirmMessageAmount(product)).toBe(lowest);
  });

  it("is nothing for a product sold by quote", () => {
    const quoteOnly = products.find((product) => !isBuyable(product));
    if (!quoteOnly) throw new Error("no quote-only product in the catalog");
    expect(affirmMessageAmount(quoteOnly)).toBeNull();
  });
});

describe("affirmCartAmount", () => {
  it("is the total the cart shows: subtotal plus parcel shipping", () => {
    expect(affirmCartAmount({ subtotal: 350000, shipping: 4500, hasFreight: false })).toBe(354500);
  });

  it("leaves shipping out when freight is billed separately, as the cart's total does", () => {
    expect(affirmCartAmount({ subtotal: 418800, shipping: 35000, hasFreight: true })).toBe(418800);
  });

  it("is nothing for an empty cart", () => {
    expect(affirmCartAmount({ subtotal: 0, shipping: 0, hasFreight: false })).toBeNull();
  });

  it("is nothing outside $50 to $30,000", () => {
    expect(affirmCartAmount({ subtotal: 400, shipping: 4500, hasFreight: false })).toBeNull();
    expect(affirmCartAmount({ subtotal: 500, shipping: 4500, hasFreight: false })).toBe(5000);
    expect(affirmCartAmount({ subtotal: 2995500, shipping: 4500, hasFreight: false })).toBe(3000000);
    expect(affirmCartAmount({ subtotal: 2995501, shipping: 4500, hasFreight: false })).toBeNull();
  });
});
