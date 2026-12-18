import "server-only";
import type Stripe from "stripe";
import { buildSplitPart2Params } from "@/lib/server/split-checkout";
import type { SplitRecord, SplitStore } from "@/lib/server/split-store";

/**
 * The steps of an order paid with two cards, after payment 1 has started.
 * Each card is authorised and held by its own Stripe Checkout session; nothing
 * here charges a card except `handleSplitEvent`, and only once both are held.
 */

export interface SplitDeps {
  store: SplitStore;
  stripe: Stripe;
  siteUrl: string;
}

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

/**
 * Given a completed payment 1 session, marks the first card held and returns
 * the one payment 2 page for the split, creating it if need be. Null when the
 * session is not a held first payment of a split that is still open.
 *
 * Called by both the buyer's redirect and Stripe's webhook, possibly at once.
 * The hold time is saved once and fixes the second page's expiry, so both
 * callers ask Stripe for the identical session under one idempotency key. That
 * page's expiry is what later releases the first card if the buyer walks away.
 */
export async function ensureSecondSession(
  session: Stripe.Checkout.Session,
  deps: SplitDeps,
): Promise<{ url: string; split: SplitRecord } | null> {
  const splitId = session.metadata?.split;
  if (!splitId || session.metadata?.part !== "1" || session.status !== "complete") return null;

  const existing = await deps.store.get(splitId);
  if (!existing || existing.part1SessionId !== session.id) return null;
  if (existing.status === "paid" || existing.status === "cancelled") return null;

  const paymentId = idOf(session.payment_intent);
  const customerId = idOf(session.customer);
  if (!paymentId || !customerId) return null;
  // The session's own payment_status is not enough: only a payment that is
  // authorised and awaiting capture is a hold we can build the second half on.
  const payment = await deps.stripe.paymentIntents.retrieve(paymentId);
  if (payment.status !== "requires_capture") return null;

  const split = await deps.store.markFirstHeld(splitId, { stripeCustomerId: customerId, part1PaymentId: paymentId });
  if (split.status !== "first_held") return null;
  if (split.part2Url) return { url: split.part2Url, split };

  // Payment 2 collects no shipping address, so Stripe taxes it at the address
  // on the customer. Save the one given in payment 1 there before creating it.
  const shipping = session.collected_information?.shipping_details;
  if (shipping) {
    await deps.stripe.customers.update(customerId, {
      shipping: { name: shipping.name, address: shipping.address as Stripe.AddressParam },
    });
  }

  const second = await deps.stripe.checkout.sessions.create(buildSplitPart2Params(split, { siteUrl: deps.siteUrl }), {
    idempotencyKey: `split-${split.id}-part2`,
  });
  if (!second.url) throw new Error(`Stripe returned no URL for session ${second.id}`);
  await deps.store.setPart2Session(split.id, { sessionId: second.id, url: second.url });
  return { url: second.url, split: { ...split, part2SessionId: second.id, part2Url: second.url } };
}
