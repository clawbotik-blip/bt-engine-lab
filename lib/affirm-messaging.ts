import type { Product } from "@/lib/products";
import { purchasablesFor } from "@/lib/purchasable";

/**
 * Which price, if any, a product page shows Affirm's pay-over-time message
 * for. The wording and the monthly figures come from Stripe and Affirm; this
 * only decides the amount they are asked about.
 */

/** What Affirm finances on this Stripe account: $50 to $30,000 per order. */
export const AFFIRM_MIN_CENTS = 5000;
export const AFFIRM_MAX_CENTS = 3000000;

/**
 * The lowest of the prices, which is the one the page shows ("From $…"), or
 * null when there is none or Affirm would not finance it. A dearer model in
 * range does not count: the message must match the price beside it.
 */
export function affirmAmountFor(prices: number[]): number | null {
  if (prices.length === 0) return null;
  const lowest = Math.min(...prices);
  return lowest >= AFFIRM_MIN_CENTS && lowest <= AFFIRM_MAX_CENTS ? lowest : null;
}

/**
 * The amount in cents for the cart's Affirm message: the total the cart shows,
 * which leaves shipping out when freight is billed separately. Null for an
 * empty cart or a total Affirm would not finance.
 */
export function affirmCartAmount(cart: { subtotal: number; shipping: number; hasFreight: boolean }): number | null {
  if (cart.subtotal <= 0) return null;
  return affirmAmountFor([cart.hasFreight ? cart.subtotal : cart.subtotal + cart.shipping]);
}

/** The amount in cents for a product's Affirm message; null for quote-only products. */
export function affirmMessageAmount(product: Product): number | null {
  return affirmAmountFor(purchasablesFor(product).map((item) => item.price));
}
