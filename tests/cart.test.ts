import { describe, expect, it } from "vitest";
import {
  cartCount,
  cartHasFreight,
  cartShipping,
  cartReducer,
  cartSubtotal,
  parseStoredCart,
  CART_STORAGE_KEY,
  LEGACY_CART_STORAGE_KEYS,
  type CartLine,
} from "@/lib/cart";

const QUOTE_ONLY = "BP-TPEX-100";

describe("cartReducer", () => {
  it("adds a new line with quantity 1 by default", () => {
    expect(cartReducer([], { type: "add", sku: "BTE-CLT-INC-0002" })).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 1 }]);
  });

  it("merges quantity when the SKU is already in the cart", () => {
    const state: CartLine[] = [{ sku: "BTE-CLT-INC-0002", quantity: 1 }];
    expect(cartReducer(state, { type: "add", sku: "BTE-CLT-INC-0002", quantity: 2 })).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 3 }]);
  });

  it("ignores a SKU that cannot be bought online", () => {
    expect(cartReducer([], { type: "add", sku: QUOTE_ONLY })).toEqual([]);
    expect(cartReducer([], { type: "add", sku: "nope" })).toEqual([]);
  });

  it("caps a merged quantity at 99", () => {
    const state: CartLine[] = [{ sku: "BTE-CLT-INC-0002", quantity: 98 }];
    expect(cartReducer(state, { type: "add", sku: "BTE-CLT-INC-0002", quantity: 5 })).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 99 }]);
  });

  it("sets a quantity, rounding down and capping at 99", () => {
    const state: CartLine[] = [{ sku: "BTE-CLT-INC-0002", quantity: 1 }];
    expect(cartReducer(state, { type: "setQuantity", sku: "BTE-CLT-INC-0002", quantity: 2.7 })).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 2 }]);
    expect(cartReducer(state, { type: "setQuantity", sku: "BTE-CLT-INC-0002", quantity: 150 })).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 99 }]);
  });

  it("removes the line when quantity is set below 1 or is not a number", () => {
    const state: CartLine[] = [{ sku: "BTE-CLT-INC-0002", quantity: 2 }];
    expect(cartReducer(state, { type: "setQuantity", sku: "BTE-CLT-INC-0002", quantity: 0 })).toEqual([]);
    expect(cartReducer(state, { type: "setQuantity", sku: "BTE-CLT-INC-0002", quantity: Number.NaN })).toEqual([]);
  });

  it("removes one line and clears all lines", () => {
    const state: CartLine[] = [
      { sku: "BTE-CLT-INC-0002", quantity: 1 },
      { sku: "BTE-CLT-INC-0004", quantity: 1 },
    ];
    expect(cartReducer(state, { type: "remove", sku: "BTE-CLT-INC-0002" })).toEqual([{ sku: "BTE-CLT-INC-0004", quantity: 1 }]);
    expect(cartReducer(state, { type: "clear" })).toEqual([]);
  });

  it("does not mutate the previous state", () => {
    const state: CartLine[] = [{ sku: "BTE-CLT-INC-0002", quantity: 1 }];
    cartReducer(state, { type: "add", sku: "BTE-CLT-INC-0002" });
    expect(state).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 1 }]);
  });

  it("sanitizes lines on replace", () => {
    expect(
      cartReducer([], {
        type: "replace",
        lines: [
          { sku: QUOTE_ONLY, quantity: 1 },
          { sku: "BTE-CLT-INC-0002", quantity: 500 },
        ],
      }),
    ).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 99 }]);
  });
});

describe("parseStoredCart", () => {
  it("returns an empty cart for missing or malformed storage", () => {
    expect(parseStoredCart(null)).toEqual([]);
    expect(parseStoredCart("")).toEqual([]);
    expect(parseStoredCart("not json")).toEqual([]);
    expect(parseStoredCart("{}")).toEqual([]);
    expect(parseStoredCart("null")).toEqual([]);
    expect(parseStoredCart('[{"sku":1}]')).toEqual([]);
    expect(parseStoredCart('[null,"x",3]')).toEqual([]);
  });

  it("drops lines that are no longer buyable and keeps the rest", () => {
    const raw = JSON.stringify([
      { sku: QUOTE_ONLY, quantity: 1 },
      { sku: "BTE-CLT-INC-0002", quantity: 2 },
    ]);
    expect(parseStoredCart(raw)).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 2 }]);
  });

  it("clamps stored quantities and drops non-positive ones", () => {
    const raw = JSON.stringify([
      { sku: "BTE-CLT-INC-0002", quantity: 1000 },
      { sku: "BTE-CLT-INC-0004", quantity: 0 },
      { sku: "BTE-CLT-INC-0008", quantity: "3" },
    ]);
    expect(parseStoredCart(raw)).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 99 }]);
  });

  it("merges duplicate SKUs", () => {
    const raw = JSON.stringify([
      { sku: "BTE-CLT-INC-0002", quantity: 1 },
      { sku: "BTE-CLT-INC-0002", quantity: 2 },
    ]);
    expect(parseStoredCart(raw)).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 3 }]);
  });
});

describe("cart totals", () => {
  it("sums the subtotal in cents from catalog prices", () => {
    expect(cartSubtotal([{ sku: "BTE-CLT-INC-0002", quantity: 2 }])).toBe(837600);
    expect(cartSubtotal([])).toBe(0);
  });

  it("counts items across lines", () => {
    expect(
      cartCount([
        { sku: "BTE-CLT-INC-0002", quantity: 2 },
        { sku: "BTE-CLT-INC-0004", quantity: 3 },
      ]),
    ).toBe(5);
  });

  it("finds no freight in a cart of parcel items", () => {
    expect(cartHasFreight([{ sku: "BTE-CLT-INC-0002", quantity: 1 }])).toBe(false);
    expect(cartHasFreight([])).toBe(false);
  });
});

describe("carts saved before the SKU change", () => {
  it("are stored under a new key, so an old cart is never loaded", () => {
    expect(CART_STORAGE_KEY).toBe("btel-cart-v2");
    expect(LEGACY_CART_STORAGE_KEYS).toContain("btel-cart-v1");
    expect(LEGACY_CART_STORAGE_KEYS).not.toContain(CART_STORAGE_KEY);
  });

  it("lose any line that still names an old SKU", () => {
    const saved = JSON.stringify([{ sku: "SCO2W", quantity: 2 }, { sku: "BTE-CLT-INC-0002", quantity: 1 }]);
    expect(parseStoredCart(saved)).toEqual([{ sku: "BTE-CLT-INC-0002", quantity: 1 }]);
  });
});

describe("cartShipping (the amount the cart drawer shows)", () => {
  const FLAT = 2500;
  const incubator = "BTE-CLT-INC-0002";
  const camera = "BTE-LWS-CAM-0001";

  it("is nothing for an empty cart", () => {
    expect(cartShipping([], FLAT)).toBe(0);
  });

  it("is the flat rate once for ordinary parcel items, whatever the quantity", () => {
    expect(cartShipping([{ sku: camera, quantity: 4 }], FLAT)).toBe(2500);
  });

  it("is $350 for each large incubator, with no flat rate on top", () => {
    expect(cartShipping([{ sku: incubator, quantity: 2 }], FLAT)).toBe(70000);
  });

  it("adds the flat rate once when incubators and ordinary items are mixed", () => {
    expect(
      cartShipping(
        [
          { sku: incubator, quantity: 1 },
          { sku: camera, quantity: 2 },
        ],
        FLAT,
      ),
    ).toBe(37500);
  });

  it("ignores lines that can no longer be bought", () => {
    expect(cartShipping([{ sku: "GONE-1", quantity: 3 }], FLAT)).toBe(0);
  });

  it("matches what checkout charges for the same cart", async () => {
    const { buildSessionParams, checkCart } = await import("@/lib/server/checkout");
    const cart = [
      { sku: incubator, quantity: 3 },
      { sku: camera, quantity: 1 },
    ];
    const checked = checkCart(cart);
    if (!checked.ok) throw new Error("cart should be valid");
    const params = buildSessionParams(checked.lines, { siteUrl: "https://shop.test", priceMap: {}, parcelShippingCents: FLAT });
    expect(params.shipping_options?.[0].shipping_rate_data?.fixed_amount?.amount).toBe(cartShipping(cart, FLAT));
  });
});
