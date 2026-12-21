import "server-only";
import type Stripe from "stripe";
import { z } from "zod";
import { MAX_QTY, shippingTotal } from "@/lib/cart";
import { getPurchasable, type Purchasable } from "@/lib/purchasable";
import { FREIGHT_NOTICE, FREIGHT_SHIPPING_OPTION_NAME } from "@/lib/store-copy";
import { PRODUCT_TAX_CODE } from "@/lib/tax";

/**
 * What the browser may send: SKUs and quantities, nothing else. `.strict()`
 * rejects any extra field (a price, a total) instead of silently ignoring it.
 */
export const checkoutRequestSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            sku: z.string().min(1).max(100),
            quantity: z.number().int().min(1).max(MAX_QTY),
          })
          .strict(),
      )
      .min(1)
      .max(50),
    /** Present when the buyer pays with two cards: cents of the items subtotal for the first. */
    split: z.object({ firstCardCents: z.number().int().positive() }).strict().optional(),
  })
  .strict();

export interface CheckoutLine {
  item: Purchasable;
  quantity: number;
}

export type CartCheck = { ok: true; lines: CheckoutLine[] } | { ok: false; invalidSkus: string[] };

/**
 * Re-prices a cart from the catalog. Any SKU that is unknown, quote-only, out
 * of stock, or over the quantity limit once duplicates are merged fails the
 * whole cart, so nothing is ever charged for an item that cannot be sold.
 */
export function checkCart(items: { sku: string; quantity: number }[]): CartCheck {
  const quantities = new Map<string, number>();
  for (const { sku, quantity } of items) {
    quantities.set(sku, (quantities.get(sku) ?? 0) + quantity);
  }

  const lines: CheckoutLine[] = [];
  const invalidSkus: string[] = [];
  for (const [sku, quantity] of quantities) {
    const item = getPurchasable(sku);
    if (!item || quantity > MAX_QTY) invalidSkus.push(sku);
    else lines.push({ item, quantity });
  }

  return invalidSkus.length > 0 ? { ok: false, invalidSkus } : { ok: true, lines };
}

export interface SessionOptions {
  siteUrl: string;
  /** SKU → Stripe price, written by scripts/sync-stripe-products.ts. */
  priceMap: Record<string, { priceId: string; amount: number }>;
  parcelShippingCents: number;
}

const METADATA_VALUE_LIMIT = 500;

/** "SKU:qty,SKU:qty", cut at a line boundary to fit Stripe's metadata limit. */
function cartMetadata(lines: CheckoutLine[]): string {
  let out = "";
  for (const { item, quantity } of lines) {
    const next = `${out ? "," : ""}${item.sku}:${quantity}`;
    if (out.length + next.length > METADATA_VALUE_LIMIT) break;
    out += next;
  }
  return out;
}

export function shippingOption(displayName: string, amount: number): Stripe.Checkout.SessionCreateParams.ShippingOption {
  return {
    shipping_rate_data: {
      type: "fixed_amount",
      display_name: displayName,
      fixed_amount: { amount, currency: "usd" },
      tax_behavior: "exclusive",
    },
  };
}

/**
 * Shipping charged at checkout for an order with no freight: each item that
 * has its own rate pays it per unit, and the flat parcel rate is added once if
 * the order also holds items without one.
 */
export function parcelShippingTotal(lines: CheckoutLine[], flatRateCents: number): number {
  return shippingTotal(
    lines.map(({ item, quantity }) => ({ shippingCents: item.shippingCents, quantity })),
    flatRateCents,
  );
}

/** The one shipping option an order is offered: unpriced freight, or the parcel total. */
export function orderShippingOption(
  lines: CheckoutLine[],
  parcelShippingCents: number,
): Stripe.Checkout.SessionCreateParams.ShippingOption {
  return lines.some((l) => l.item.shippingClass === "freight")
    ? shippingOption(FREIGHT_SHIPPING_OPTION_NAME, 0)
    : shippingOption("Standard shipping", parcelShippingTotal(lines, parcelShippingCents));
}

/** Shown beside the required terms checkbox, with links to the policies. */
export function termsAcceptanceMessage(siteUrl: string): string {
  return `I agree to the [Terms of Sale](${siteUrl}/legal/terms-of-sale) and the [Returns & Refunds policy](${siteUrl}/legal/returns).`;
}

export function buildSessionParams(lines: CheckoutLine[], opts: SessionOptions): Stripe.Checkout.SessionCreateParams {
  const hasFreight = lines.some((l) => l.item.shippingClass === "freight");

  const line_items = lines.map(({ item, quantity }): Stripe.Checkout.SessionCreateParams.LineItem => {
    // A synced Stripe price is used only while it still matches the catalog;
    // after a price change the catalog wins until the sync script is re-run.
    const synced = opts.priceMap[item.sku];
    if (synced && synced.amount === item.price) return { price: synced.priceId, quantity };
    return {
      quantity,
      price_data: {
        currency: item.currency,
        unit_amount: item.price,
        tax_behavior: "exclusive",
        product_data: {
          name: item.name,
          tax_code: PRODUCT_TAX_CODE,
          metadata: { sku: item.sku },
        },
      },
    };
  });

  return {
    mode: "payment",
    line_items,
    // A Stripe Customer on every order, so freight can be invoiced afterwards.
    customer_creation: "always",
    automatic_tax: { enabled: true },
    shipping_address_collection: { allowed_countries: ["US"] },
    // Freight is quoted and invoiced after the order, so checkout charges none.
    shipping_options: [orderShippingOption(lines, opts.parcelShippingCents)],
    billing_address_collection: "required",
    phone_number_collection: { enabled: true },
    tax_id_collection: { enabled: true },
    allow_promotion_codes: false,
    // Card, ACH, Affirm and Sunbit only. This filters the methods enabled in
    // the Stripe dashboard, so ACH, Affirm and Sunbit must also be switched on
    // there to be offered. Stripe shows the pay-over-time methods only on
    // orders they can finance (US buyers; Affirm $50 to $30,000 on this
    // account, Sunbit $60 to $19,999.99).
    allowed_payment_method_types: ["card", "us_bank_account", "affirm", "sunbit"],
    consent_collection: { terms_of_service: "required" },
    custom_text: {
      terms_of_service_acceptance: { message: termsAcceptanceMessage(opts.siteUrl) },
      ...(hasFreight ? { submit: { message: FREIGHT_NOTICE } } : {}),
    },
    metadata: { cart: cartMetadata(lines), hasFreight: String(hasFreight) },
    success_url: `${opts.siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.siteUrl}/checkout/cancel`,
  };
}
