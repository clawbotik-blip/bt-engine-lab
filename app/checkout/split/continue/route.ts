import { NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import { ensureSecondSession } from "@/lib/server/split-flow";
import { prismaSplitStore } from "@/lib/server/split-store";
import { getStripe } from "@/lib/server/stripe";
import { requestSiteUrl } from "@/lib/site-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Where Stripe returns the buyer after payment 1 of a split order. It sends
 * them straight on to payment 2. Nothing is charged or recorded here: the
 * webhook does that. A buyer who reloads this address gets the same page again.
 *
 * It always answers with a redirect. Anything that is not a held first payment
 * goes to the ordinary "checkout cancelled" page, which promises nothing.
 */
export async function GET(request: Request) {
  const siteUrl = requestSiteUrl(request);
  const to = (target: string) => NextResponse.redirect(target.startsWith("/") ? `${siteUrl}${target}` : target, 303);

  const sessionId = new URL(request.url).searchParams.get("session_id");
  const stripe = getStripe();
  const db = getDb();
  if (!sessionId || !/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId) || !stripe || !db) return to("/checkout/cancel");

  let splitId: string | undefined;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    splitId = session.metadata?.split;
    if (!splitId) return to("/checkout/cancel");

    const store = prismaSplitStore(db);
    const second = await ensureSecondSession(session, { store, stripe, siteUrl });
    if (second) return to(second.url);

    const split = await store.get(splitId);
    if (split?.status === "paid" && split.part2SessionId) {
      return to(`/checkout/success?session_id=${encodeURIComponent(split.part2SessionId)}`);
    }
    return to("/checkout/cancel");
  } catch (err) {
    console.error("Split checkout could not continue:", err);
    // With a known split, its own page lets the buyer retry or cancel the hold.
    return to(splitId ? `/checkout/split/${encodeURIComponent(splitId)}` : "/checkout/cancel");
  }
}
