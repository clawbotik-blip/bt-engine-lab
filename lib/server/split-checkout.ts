import "server-only";
import type Stripe from "stripe";
import { orderShippingOption, termsAcceptanceMessage, type CheckoutLine, type SessionOptions } from "@/lib/server/checkout";
import { getDb } from "@/lib/server/db";
import type { OrderItem } from "@/lib/server/orders";
import type { SplitRecord } from "@/lib/server/split-store";
import { getStripe } from "@/lib/server/stripe";
import { FREIGHT_NOTICE, SPLIT_PART1_SUBMIT_NOTICE, SPLIT_PART2_SUBMIT_NOTICE } from "@/lib/store-copy";
import { PRODUCT_TAX_CODE } from "@/lib/tax";

/**
 * Whether buyers may pay with two cards. Off unless switched on explicitly,
 * and never on without the database that tracks a split or without Stripe.
 */
export function splitEnabled(): boolean {
  return process.env.SPLIT_PAYMENT_ENABLED?.trim() === "true" && getDb() !== null && getStripe() !== null;
}

/**
 * How long the second payment page stays open after the first card is held.
 * Stripe's minimum is 30 minutes; the extra minute keeps a slow request from
 * falling under it. Its expiry is what releases an abandoned first hold.
 */
export const SPLIT_SECOND_SESSION_SECONDS = 31 * 60;

const SUMMARY_LIMIT = 300;

/** "Name × 1, Name × 2", cut at a whole item so it fits a Stripe description. */
export function splitItemsSummary(items: OrderItem[]): string {
  const parts = items.map((item) => `${item.name} × ${item.quantity}`);
  let out = "";
  for (let i = 0; i < parts.length; i += 1) {
    const next = out ? `${out}, ${parts[i]}` : parts[i];
    const left = parts.length - i - 1;
    const tail = left > 0 ? ` and ${left} more` : "";
    if (out && next.length + tail.length > SUMMARY_LIMIT) return `${out} and ${parts.length - i} more`;
    out = next;
  }
  return out.slice(0, SUMMARY_LIMIT);
}

/** The single line a split payment page shows: this card's share of the items. */
function partLineItem(split: SplitRecord, part: 1 | 2, amount: number): Stripe.Checkout.SessionCreateParams.LineItem {
  return {
    quantity: 1,
    price_data: {
      currency: "usd",
      unit_amount: amount,
      tax_behavior: "exclusive",
      product_data: {
        name: `BT Engine Lab order — payment ${part} of 2`,
        description: splitItemsSummary(split.items),
        tax_code: PRODUCT_TAX_CODE,
      },
    },
  };
}

/**
 * What both payment pages of a split share. Cards and Affirm only, because
 * both can be held and a bank debit cannot; and held rather than charged, so
 * neither payment is charged until both are approved. Affirm must also be
 * switched on in the Stripe dashboard to be offered. The `split` metadata (and
 * the absence of `cart`) keeps ordinary order handling away from these sessions.
 */
function partBase(split: SplitRecord, part: 1 | 2) {
  const tag = { split: split.id, part: String(part) };
  return {
    mode: "payment",
    automatic_tax: { enabled: true },
    billing_address_collection: "required",
    allow_promotion_codes: false,
    allowed_payment_method_types: ["card", "affirm"],
    // Link rides along with cards and brings its own bank payment, which
    // cannot be relied on to hold. Keep it off these pages.
    wallet_options: { link: { display: "never" } },
    payment_intent_data: { capture_method: "manual", metadata: tag },
    metadata: { ...tag, hasFreight: String(split.hasFreight) },
  } satisfies Partial<Stripe.Checkout.SessionCreateParams>;
}

/**
 * Payment 1 of 2: collects everything an ordinary checkout does (address,
 * phone, tax ID, terms) and carries the order's shipping, but charges only the
 * first card's share of the items.
 */
export function buildSplitPart1Params(
  split: SplitRecord,
  lines: CheckoutLine[],
  opts: SessionOptions,
): Stripe.Checkout.SessionCreateParams {
  return {
    ...partBase(split, 1),
    line_items: [partLineItem(split, 1, split.firstCardCents)],
    customer_creation: "always",
    shipping_address_collection: { allowed_countries: ["US"] },
    shipping_options: [orderShippingOption(lines, opts.parcelShippingCents)],
    phone_number_collection: { enabled: true },
    tax_id_collection: { enabled: true },
    consent_collection: { terms_of_service: "required" },
    custom_text: {
      terms_of_service_acceptance: { message: termsAcceptanceMessage(opts.siteUrl) },
      submit: { message: split.hasFreight ? `${SPLIT_PART1_SUBMIT_NOTICE} ${FREIGHT_NOTICE}` : SPLIT_PART1_SUBMIT_NOTICE },
    },
    success_url: `${opts.siteUrl}/checkout/split/continue?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.siteUrl}/checkout/cancel`,
  };
}

/**
 * Payment 2 of 2: the rest of the items, for the customer payment 1 created.
 * It collects no shipping address, so it is taxed at the address already saved
 * on that customer and the buyer cannot send the two halves to different places.
 */
export function buildSplitPart2Params(
  split: SplitRecord,
  opts: { siteUrl: string; expiresAt?: number },
): Stripe.Checkout.SessionCreateParams {
  if (!split.heldAt || !split.stripeCustomerId) {
    throw new Error(`Split ${split.id} has no held first payment`);
  }
  return {
    // The payment is given no shipping address of its own, though Affirm likes
    // one: Stripe refuses it on a page that calculates tax automatically.
    ...partBase(split, 2),
    line_items: [partLineItem(split, 2, split.subtotal - split.firstCardCents)],
    customer: split.stripeCustomerId,
    // Each card has its own billing address; let Checkout save what it collects.
    customer_update: { address: "auto", name: "auto" },
    custom_text: { submit: { message: SPLIT_PART2_SUBMIT_NOTICE } },
    // Fixed from the moment of the hold, so the redirect and the webhook ask
    // Stripe for the identical session and its idempotency key holds. A later
    // retry passes its own expiry, since Stripe wants at least 30 minutes.
    expires_at: opts.expiresAt ?? Math.floor(split.heldAt.getTime() / 1000) + SPLIT_SECOND_SESSION_SECONDS,
    success_url: `${opts.siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.siteUrl}/checkout/split/${split.id}`,
  };
}
