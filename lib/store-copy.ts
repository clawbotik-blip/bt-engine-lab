/**
 * Store wording that has to read the same everywhere it appears: the cart, the
 * product pages, Stripe Checkout, the confirmation email and the policy pages.
 */

export const FREIGHT_NOTICE =
  "Freight is quoted and billed separately after your order. If you don't accept the freight quote, you can cancel for a full refund any time before your order ships.";

export const FREIGHT_SHIPPING_OPTION_NAME = "Freight — quoted and billed separately";

export const TAX_EXEMPT_NOTICE = "Tax-exempt or buying for resale? Request a quote.";

export const TAX_NOTICE = "Sales tax calculated at checkout";

export const NO_STRIPE_MESSAGE = "Online checkout is not available yet — request a quote";

export const OUT_OF_STOCK_NOTICE = "Out of stock online";

/** Shown in the footer, the cart and the Terms of Sale. Must match what Stripe Checkout offers. */
export const PAYMENT_METHODS_NOTICE =
  "We accept Visa, Mastercard, American Express, Discover, Apple Pay, Google Pay and US bank transfer (ACH). Pay over time with Affirm or Sunbit on eligible orders.";

/** Shown in the cart and the Terms of Sale. Describes paying one order in two payments. */
export const SPLIT_PAYMENT_NOTICE =
  "You can split an order into two payments, each on a credit card or with Affirm. Neither payment is charged unless both are approved; a temporary hold may show on the first until then.";

/** Beside the pay button on each of the two Stripe pages of a split order. */
export const SPLIT_PART1_SUBMIT_NOTICE =
  "This is payment 1 of 2. It is held, not charged, until your second payment is approved.";
export const SPLIT_PART2_SUBMIT_NOTICE =
  "This is payment 2 of 2. Both payments are charged once this one is approved.";

export const SPLIT_UNAVAILABLE_MESSAGE =
  "Splitting an order into two payments isn't available right now. Please check out with a single payment or request a quote.";

/** The lead-in to the policy links beside the cart's checkout button. */
export const CHECKOUT_AGREEMENT = "By placing this order you agree to our";

export const PRICES_IN_USD = "Prices in USD";

/** For buyable items that ship by parcel: shipping is charged at checkout, not invoiced later. */
export const PARCEL_NOTICE = "Ships by parcel carrier. Flat-rate shipping is added at checkout.";

/** For buyable items that carry their own shipping charge per unit. */
export function unitShippingNotice(cents: number): string {
  const dollars = (cents / 100).toFixed(2);
  return "Shipping is $" + dollars + " for each unit, added at checkout.";
}
