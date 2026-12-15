import { describe, expect, it } from "vitest";
import {
  cartCount,
  cartHasFreight,
  cartReducer,
  cartSubtotal,
  parseStoredCart,
  type CartLine,
} from "@/lib/cart";

const QUOTE_ONLY = "BP-TPEX-100";

describe("cartReducer", () => {
  it("adds a new line with quantity 1 by default", () => {
    expect(cartReducer([], { type: "add", sku: "SCO2W" })).toEqual([{ sku: "SCO2W", quantity: 1 }]);
  });

  it("merges quantity when the SKU is already in the cart", () => {
    const state: CartLine[] = [{ sku: "SCO2W", quantity: 1 }];
    expect(cartReducer(state, { type: "add", sku: "SCO2W", quantity: 2 })).toEqual([{ sku: "SCO2W", quantity: 3 }]);
  });

  it("ignores a SKU that cannot be bought online", () => {
    expect(cartReducer([], { type: "add", sku: QUOTE_ONLY })).toEqual([]);
    expect(cartReducer([], { type: "add", sku: "nope" })).toEqual([]);
  });

  it("caps a merged quantity at 99", () => {
    const state: CartLine[] = [{ sku: "SCO2W", quantity: 98 }];
    expect(cartReducer(state, { type: "add", sku: "SCO2W", quantity: 5 })).toEqual([{ sku: "SCO2W", quantity: 99 }]);
  });

  it("sets a quantity, rounding down and capping at 99", () => {
    const state: CartLine[] = [{ sku: "SCO2W", quantity: 1 }];
    expect(cartReducer(state, { type: "setQuantity", sku: "SCO2W", quantity: 2.7 })).toEqual([{ sku: "SCO2W", quantity: 2 }]);
    expect(cartReducer(state, { type: "setQuantity", sku: "SCO2W", quantity: 150 })).toEqual([{ sku: "SCO2W", quantity: 99 }]);
  });

  it("removes the line when quantity is set below 1 or is not a number", () => {
    const state: CartLine[] = [{ sku: "SCO2W", quantity: 2 }];
    expect(cartReducer(state, { type: "setQuantity", sku: "SCO2W", quantity: 0 })).toEqual([]);
    expect(cartReducer(state, { type: "setQuantity", sku: "SCO2W", quantity: Number.NaN })).toEqual([]);
  });

  it("removes one line and clears all lines", () => {
    const state: CartLine[] = [
      { sku: "SCO2W", quantity: 1 },
      { sku: "SCO5W", quantity: 1 },
    ];
    expect(cartReducer(state, { type: "remove", sku: "SCO2W" })).toEqual([{ sku: "SCO5W", quantity: 1 }]);
    expect(cartReducer(state, { type: "clear" })).toEqual([]);
  });

  it("does not mutate the previous state", () => {
    const state: CartLine[] = [{ sku: "SCO2W", quantity: 1 }];
    cartReducer(state, { type: "add", sku: "SCO2W" });
    expect(state).toEqual([{ sku: "SCO2W", quantity: 1 }]);
  });

  it("sanitizes lines on replace", () => {
    expect(
      cartReducer([], {
        type: "replace",
        lines: [
          { sku: QUOTE_ONLY, quantity: 1 },
          { sku: "SCO2W", quantity: 500 },
        ],
      }),
    ).toEqual([{ sku: "SCO2W", quantity: 99 }]);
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
      { sku: "SCO2W", quantity: 2 },
    ]);
    expect(parseStoredCart(raw)).toEqual([{ sku: "SCO2W", quantity: 2 }]);
  });

  it("clamps stored quantities and drops non-positive ones", () => {
    const raw = JSON.stringify([
      { sku: "SCO2W", quantity: 1000 },
      { sku: "SCO5W", quantity: 0 },
      { sku: "SCO5A", quantity: "3" },
    ]);
    expect(parseStoredCart(raw)).toEqual([{ sku: "SCO2W", quantity: 99 }]);
  });

  it("merges duplicate SKUs", () => {
    const raw = JSON.stringify([
      { sku: "SCO2W", quantity: 1 },
      { sku: "SCO2W", quantity: 2 },
    ]);
    expect(parseStoredCart(raw)).toEqual([{ sku: "SCO2W", quantity: 3 }]);
  });
});

describe("cart totals", () => {
  it("sums the subtotal in cents from catalog prices", () => {
    expect(cartSubtotal([{ sku: "SCO2W", quantity: 2 }])).toBe(837600);
    expect(cartSubtotal([])).toBe(0);
  });

  it("counts items across lines", () => {
    expect(
      cartCount([
        { sku: "SCO2W", quantity: 2 },
        { sku: "SCO5W", quantity: 3 },
      ]),
    ).toBe(5);
  });

  it("knows when a cart contains freight", () => {
    expect(cartHasFreight([{ sku: "SCO2W", quantity: 1 }])).toBe(true);
    expect(cartHasFreight([])).toBe(false);
  });
});
