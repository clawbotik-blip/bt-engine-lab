import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getDb } from "@/lib/server/db";
import { getMailer } from "@/lib/server/email";
import { handleStripeEvent, prismaOrderStore } from "@/lib/server/orders";
import { getStripe } from "@/lib/server/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe's webhook. Any non-2xx answer makes Stripe retry later, which is what
 * we want whenever the order could not be recorded.
 */
export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const db = getDb();
  if (!stripe || !secret || !db) {
    return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  // The signature covers the exact bytes Stripe sent, so read the raw body.
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const result = await handleStripeEvent(event, { store: prismaOrderStore(db), stripe, mailer: getMailer() });
    return NextResponse.json({ received: true, handled: result.handled });
  } catch (err) {
    console.error(`Stripe webhook failed for event ${event.id}:`, err);
    return NextResponse.json({ error: "Webhook handling failed" }, { status: 500 });
  }
}
