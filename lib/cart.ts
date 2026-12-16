import { getPurchasable } from "@/lib/purchasable";

/** A cart line holds only what was chosen; names and prices are always looked up. */
export interface CartLine {
  sku: string;
  quantity: number;
}

/** v2: SKUs were regenerated (BTE-…), so carts saved under v1 are dropped. */
export const CART_STORAGE_KEY = "btel-cart-v2";
/** Keys of earlier cart formats, removed from the browser when the cart loads. */
export const LEGACY_CART_STORAGE_KEYS = ["btel-cart-v1"];
export const MAX_QTY = 99;

export type CartAction =
  | { type: "add"; sku: string; quantity?: number }
  | { type: "setQuantity"; sku: string; quantity: number }
  | { type: "remove"; sku: string }
  | { type: "clear" }
  | { type: "replace"; lines: CartLine[] };

/** A whole quantity from 1 to MAX_QTY, or 0 when the value is not a usable quantity. */
function toQuantity(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  const whole = Math.floor(value);
  if (whole < 1) return 0;
  return Math.min(whole, MAX_QTY);
}

/** Keeps only buyable SKUs with usable quantities, merging duplicates. */
function sanitize(lines: readonly unknown[]): CartLine[] {
  const merged = new Map<string, number>();
  for (const line of lines) {
    if (typeof line !== "object" || line === null) continue;
    const { sku, quantity } = line as { sku?: unknown; quantity?: unknown };
    if (typeof sku !== "string" || !getPurchasable(sku)) continue;
    const qty = toQuantity(quantity);
    if (qty === 0) continue;
    merged.set(sku, Math.min((merged.get(sku) ?? 0) + qty, MAX_QTY));
  }
  return [...merged].map(([sku, quantity]) => ({ sku, quantity }));
}

export function cartReducer(state: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case "add": {
      if (!getPurchasable(action.sku)) return state;
      const adding = toQuantity(action.quantity ?? 1);
      if (adding === 0) return state;
      const existing = state.find((l) => l.sku === action.sku);
      if (!existing) return [...state, { sku: action.sku, quantity: adding }];
      return state.map((l) =>
        l.sku === action.sku ? { ...l, quantity: Math.min(l.quantity + adding, MAX_QTY) } : l,
      );
    }
    case "setQuantity": {
      const quantity = toQuantity(action.quantity);
      if (quantity === 0) return state.filter((l) => l.sku !== action.sku);
      return state.map((l) => (l.sku === action.sku ? { ...l, quantity } : l));
    }
    case "remove":
      return state.filter((l) => l.sku !== action.sku);
    case "clear":
      return [];
    case "replace":
      return sanitize(action.lines);
  }
}

/** Reads a cart saved in the browser. Never throws: bad data yields an empty or reduced cart. */
export function parseStoredCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? sanitize(parsed) : [];
  } catch {
    return [];
  }
}

export function cartSubtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + (getPurchasable(l.sku)?.price ?? 0) * l.quantity, 0);
}

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.quantity, 0);
}

export function cartHasFreight(lines: CartLine[]): boolean {
  return lines.some((l) => getPurchasable(l.sku)?.shippingClass === "freight");
}

/**
 * Shipping for an order with no freight. Each unit that has its own rate pays
 * it; the flat parcel rate is added once if the order also holds a unit
 * without one. Used by the cart and by checkout, so the two always agree.
 */
export function shippingTotal(units: { shippingCents?: number; quantity: number }[], flatRateCents: number): number {
  const ownRates = units.reduce((sum, u) => sum + (u.shippingCents ?? 0) * u.quantity, 0);
  const needsFlatRate = units.some((u) => u.shippingCents === undefined);
  return ownRates + (needsFlatRate ? flatRateCents : 0);
}

/** The shipping the cart drawer shows. Lines that can no longer be bought count for nothing. */
export function cartShipping(lines: CartLine[], flatRateCents: number): number {
  const units = lines.flatMap((l) => {
    const item = getPurchasable(l.sku);
    return item ? [{ shippingCents: item.shippingCents, quantity: l.quantity }] : [];
  });
  return shippingTotal(units, flatRateCents);
}
