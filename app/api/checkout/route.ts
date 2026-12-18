import { NextResponse } from "next/server";
import stripePrices from "@/lib/stripe-prices.json";
import { buildSessionParams, checkCart, checkoutRequestSchema } from "@/lib/server/checkout";
import { getDb } from "@/lib/server/db";
import { parcelShippingCents } from "@/lib/server/parcel-rate";
import { buildSplitPart1Params, splitEnabled } from "@/lib/server/split-checkout";
import { prismaSplitStore } from "@/lib/server/split-store";
import { checkSplit, SPLIT_REASON_MESSAGE } from "@/lib/split";
import { getStripe, isLiveStripeKey } from "@/lib/server/stripe";
import { pricesForMode } from "@/lib/stripe-sync";
import { NO_STRIPE_MESSAGE, SPLIT_UNAVAILABLE_MESSAGE } from "@/lib/store-copy";

export const runtime = "nodejs";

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

  const options = {
    siteUrl: siteUrl(request),
    priceMap: pricesForMode(stripePrices, isLiveStripeKey()),
    parcelShippingCents: parcelShippingCents(process.env.PARCEL_SHIPPING_CENTS),
  };

  try {
    if (parsed.data.split) {
      // Paying with two cards: this starts payment 1 of 2. The split is checked
      // against the cart as just re-priced, never against what the browser showed.
      const db = getDb();
      if (!splitEnabled() || !db) {
        return NextResponse.json({ error: SPLIT_UNAVAILABLE_MESSAGE }, { status: 400 });
      }
      const subtotal = cart.lines.reduce((sum, l) => sum + l.item.price * l.quantity, 0);
      const split = checkSplit(subtotal, parsed.data.split.firstCardCents);
      if (!split.ok) {
        return NextResponse.json({ error: SPLIT_REASON_MESSAGE[split.reason] }, { status: 400 });
      }
      const store = prismaSplitStore(db);
      const record = await store.create({
        items: cart.lines.map(({ item, quantity }) => ({ sku: item.sku, name: item.name, quantity, unitAmount: item.price })),
        subtotal,
        firstCardCents: split.firstCents,
        hasFreight: cart.lines.some((l) => l.item.shippingClass === "freight"),
      });
      const first = await stripe.checkout.sessions.create(buildSplitPart1Params(record, cart.lines, options));
      if (!first.url) throw new Error(`Stripe returned no URL for session ${first.id}`);
      await store.setPart1Session(record.id, first.id);
      return NextResponse.json({ url: first.url });
    }

    const session = await stripe.checkout.sessions.create(buildSessionParams(cart.lines, options));
    if (!session.url) throw new Error(`Stripe returned no URL for session ${session.id}`);
    return NextResponse.json({ url: session.url });
  } catch (err) {
    // Details stay in the server log; the browser gets a generic message.
    console.error("Checkout session error:", err);
    return NextResponse.json({ error: "We couldn't start checkout. Please try again." }, { status: 502 });
  }
}
