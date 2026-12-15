import { NextResponse } from "next/server";
import stripePrices from "@/lib/stripe-prices.json";
import { buildSessionParams, checkCart, checkoutRequestSchema } from "@/lib/server/checkout";
import { getStripe, isLiveStripeKey } from "@/lib/server/stripe";
import { pricesForMode } from "@/lib/stripe-sync";
import { NO_STRIPE_MESSAGE } from "@/lib/store-copy";

export const runtime = "nodejs";

const DEFAULT_PARCEL_SHIPPING_CENTS = 1500;

function parcelShippingCents(): number {
  const raw = process.env.PARCEL_SHIPPING_CENTS?.trim();
  if (!raw || !/^\d+$/.test(raw)) return DEFAULT_PARCEL_SHIPPING_CENTS;
  return Number(raw);
}

function siteUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  return configured || new URL(request.url).origin;
}

/**
 * Starts a Stripe Checkout session for the cart. The cart is validated and
 * re-priced from the catalog before anything else, so a tampered request is
 * rejected the same way whether or not Stripe is configured.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = checkoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Your cart could not be read. Please refresh and try again." }, { status: 400 });
  }

  const cart = checkCart(parsed.data.items);
  if (!cart.ok) {
    return NextResponse.json(
      { error: "Some items in your cart can't be bought online.", invalidSkus: cart.invalidSkus },
      { status: 400 },
    );
  }

  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json({ error: NO_STRIPE_MESSAGE }, { status: 503 });
  }

  try {
    const session = await stripe.checkout.sessions.create(
      buildSessionParams(cart.lines, {
        siteUrl: siteUrl(request),
        priceMap: pricesForMode(stripePrices, isLiveStripeKey()),
        parcelShippingCents: parcelShippingCents(),
      }),
    );
    if (!session.url) throw new Error(`Stripe returned no URL for session ${session.id}`);
    return NextResponse.json({ url: session.url });
  } catch (err) {
    // Details stay in the server log; the browser gets a generic message.
    console.error("Checkout session error:", err);
    return NextResponse.json({ error: "We couldn't start checkout. Please try again." }, { status: 502 });
  }
}
