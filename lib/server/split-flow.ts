import "server-only";
import type Stripe from "stripe";
import type { Mailer } from "@/lib/server/email";
import { notifyOrder, type OrderInput, type OrderPayment, type OrderStore } from "@/lib/server/orders";
import { SPLIT_SECOND_SESSION_SECONDS, buildSplitPart2Params } from "@/lib/server/split-checkout";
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
  /** The clock, for tests. Defaults to the real one. */
  now?: () => Date;
}

/** How long after the hold the webhook keeps trying to open payment 2 before letting the card go. */
const GIVE_UP_OPENING_SECOND_MS = 10 * 60 * 1000;

/**
 * When the payment 2 page expires, and the idempotency key for creating it.
 * Right after the hold both come from the hold time alone, so the redirect and
 * the webhook ask for the identical page. A later attempt means the first
 * failed: Stripe requires 30 minutes of life from creation and replays a
 * failure for a repeated key, so it gets an expiry from now and its own key.
 */
function secondPageTiming(split: SplitRecord, now: Date): { expiresAt: number; idempotencyKey: string } {
  const held = Math.floor((split.heldAt ?? now).getTime() / 1000);
  const nowSeconds = Math.floor(now.getTime() / 1000);
  if (nowSeconds <= held + 30) {
    return { expiresAt: held + SPLIT_SECOND_SESSION_SECONDS, idempotencyKey: `split-${split.id}-part2` };
  }
  const expiresAt = Math.ceil(nowSeconds / 60) * 60 + SPLIT_SECOND_SESSION_SECONDS;
  return { expiresAt, idempotencyKey: `split-${split.id}-part2-${expiresAt}` };
}

/** Drops the empty fields of an address Checkout collected; Stripe takes only real values. */
function addressParam(address: Stripe.Address | null | undefined): Stripe.AddressParam {
  return Object.fromEntries(Object.entries(address ?? {}).filter(([, value]) => value != null && value !== ""));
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
  if (split.part2SessionId && split.part2Url) return existingSecondPage(split, deps);

  // Payment 2 collects no shipping address, so Stripe taxes it at the address
  // on the customer. Save the one given in payment 1 there before creating it.
  const shipping = session.collected_information?.shipping_details;
  if (shipping) {
    await deps.stripe.customers.update(customerId, {
      shipping: { name: shipping.name, address: addressParam(shipping.address) },
    });
  }

  const { expiresAt, idempotencyKey } = secondPageTiming(split, (deps.now ?? (() => new Date()))());
  const second = await deps.stripe.checkout.sessions.create(
    buildSplitPart2Params(split, { siteUrl: deps.siteUrl, expiresAt }),
    { idempotencyKey },
  );
  if (!second.url) throw new Error(`Stripe returned no URL for session ${second.id}`);
  const saved = await deps.store.setPart2Session(split.id, { sessionId: second.id, url: second.url });
  if (saved.part2SessionId !== second.id && saved.part2Url) {
    // Another caller's page was saved first. Only that one may take the second
    // card, so close this one: a payment on it would never be charged.
    await deps.stripe.checkout.sessions.expire(second.id).catch(() => undefined);
    return { url: saved.part2Url, split: saved };
  }
  return { url: second.url, split: saved };
}

/**
 * Where to send a buyer whose split already has its payment 2 page: back to it
 * while it is open, on to the confirmation once the second card is approved,
 * and nowhere (null) if it expired. An expired page means the buyer walked
 * away, so the first card is released here as well as by Stripe's expiry
 * event, in case that event never arrives.
 */
async function existingSecondPage(split: SplitRecord, deps: SplitDeps): Promise<{ url: string; split: SplitRecord } | null> {
  const second = await deps.stripe.checkout.sessions.retrieve(split.part2SessionId!);
  if (second.status === "complete") {
    return { url: `${deps.siteUrl}/checkout/success?session_id=${encodeURIComponent(second.id)}`, split };
  }
  if (second.status === "expired") {
    await deps.store.transition(split.id, ["first_held"], "cancelled");
    const after = await deps.store.get(split.id);
    if (after?.status === "cancelled") await releaseHold(deps.stripe, after.part1PaymentId);
    return null;
  }
  return { url: split.part2Url!, split };
}

export interface SplitEventDeps extends SplitDeps {
  orders: OrderStore;
  mailer: Mailer;
}

/**
 * Releases a held payment. A payment in any other state is left as it is.
 * The buyer's cancel and Stripe's "expired" event can both get here at once;
 * whichever loses finds the hold already released, which is the outcome wanted.
 */
async function releaseHold(stripe: Stripe, paymentId: string | null): Promise<void> {
  if (!paymentId) return;
  const payment = await stripe.paymentIntents.retrieve(paymentId);
  if (payment.status !== "requires_capture") return;
  try {
    await stripe.paymentIntents.cancel(paymentId);
  } catch (error) {
    const now = await stripe.paymentIntents.retrieve(paymentId);
    if (now.status !== "canceled") throw error;
  }
}

/** Emails the owner about a split that needs a person, at most once per split. */
async function alertOnce(deps: SplitEventDeps, split: SplitRecord, detail: string): Promise<void> {
  // Read afresh so the email names both payments, and mark it sent only once
  // it has been: a failed send is tried again on Stripe's next delivery. The
  // mailer's own idempotency key keeps two deliveries at once to one email.
  const current = (await deps.store.get(split.id)) ?? split;
  if (current.alertedAt) return;
  await deps.mailer.splitNeedsAttention(current, detail);
  await deps.store.markAlerted(split.id);
}

/** What a payment was made with: the card's brand and last four digits, or "affirm" and no digits. */
function methodOf(payment: Stripe.PaymentIntent): { brand: string | null; last4: string | null } {
  const charge = payment.latest_charge;
  const details = charge && typeof charge === "object" ? charge.payment_method_details : null;
  if (details?.type === "affirm") return { brand: "affirm", last4: null };
  return { brand: details?.card?.brand ?? null, last4: details?.card?.last4 ?? null };
}

/**
 * Both cards are approved: charge them and record the one order.
 *
 * Safe to run again for the same or a later delivery. A payment already
 * charged is skipped, an order already saved is only re-notified. If one card
 * has been charged and the other cannot be, the owner is alerted and the error
 * is thrown so Stripe keeps redelivering until it goes through.
 */
async function finalize(event: Stripe.Event, second: Stripe.Checkout.Session, split: SplitRecord, deps: SplitEventDeps) {
  const secondPaymentId = idOf(second.payment_intent);

  if (split.status === "cancelled") {
    // Cancelled (another tab, or the page expired) yet this card was approved.
    await releaseHold(deps.stripe, secondPaymentId);
    await alertOnce(deps, split, "The second payment was approved after the order was cancelled. Its hold has been released; neither payment was charged.");
    return;
  }

  const seen = await deps.orders.lookup(event.id, second.id);
  if (seen.order) {
    await deps.store.transition(split.id, ["first_held"], "paid");
    await notifyOrder({ store: deps.orders, mailer: deps.mailer }, { ...seen.order, payments: split.payments });
    return;
  }

  if (!secondPaymentId || !split.part1PaymentId || !split.part1SessionId) {
    throw new Error(`Split ${split.id} is missing a payment`);
  }
  await deps.store.setPart2Payment(split.id, secondPaymentId);

  const ids = [split.part1PaymentId, secondPaymentId];
  let payments = await Promise.all(ids.map((id) => deps.stripe.paymentIntents.retrieve(id, { expand: ["latest_charge"] })));

  if (payments[0].status === "canceled") {
    // The first hold is gone, so the second card must not be charged alone.
    await releaseHold(deps.stripe, secondPaymentId);
    await deps.store.transition(split.id, ["first_held"], "cancelled");
    await alertOnce(deps, split, "The first payment's hold was released before the second payment was approved. Neither payment was charged.");
    return;
  }

  try {
    for (const payment of payments) {
      if (payment.status === "succeeded") continue;
      if (payment.status !== "requires_capture") throw new Error(`Payment ${payment.id} is ${payment.status}`);
      await deps.stripe.paymentIntents.capture(payment.id);
    }
  } catch (err) {
    const now = await Promise.all(ids.map((id) => deps.stripe.paymentIntents.retrieve(id)));
    if (now.some((p) => p.status === "succeeded")) {
      await alertOnce(deps, split, `One payment has been charged and the other has not: ${err instanceof Error ? err.message : String(err)}`);
    }
    throw err;
  }
  payments = await Promise.all(ids.map((id) => deps.stripe.paymentIntents.retrieve(id, { expand: ["latest_charge"] })));

  // The buyer, address and shipping charge are the ones given in payment 1.
  const first = await deps.stripe.checkout.sessions.retrieve(split.part1SessionId);
  const sum = (pick: (s: Stripe.Checkout.Session) => number | null | undefined) => (pick(first) ?? 0) + (pick(second) ?? 0);
  const paymentOf = (session: Stripe.Checkout.Session, payment: Stripe.PaymentIntent): OrderPayment => ({
    sessionId: session.id,
    paymentIntentId: payment.id,
    amount: session.amount_total ?? payment.amount,
    ...methodOf(payment),
  });
  const input: OrderInput = {
    stripeSessionId: second.id,
    stripeCustomerId: split.stripeCustomerId,
    email: first.customer_details?.email ?? first.customer_email ?? "",
    customerName: first.customer_details?.name ?? null,
    phone: first.customer_details?.phone ?? null,
    items: split.items,
    subtotal: sum((s) => s.amount_subtotal),
    tax: sum((s) => s.total_details?.amount_tax),
    shipping: sum((s) => s.total_details?.amount_shipping),
    total: sum((s) => s.amount_total),
    currency: first.currency ?? "usd",
    shippingAddress: first.collected_information?.shipping_details ?? null,
    hasFreight: split.hasFreight,
    status: "paid",
    payments: [paymentOf(first, payments[0]), paymentOf(second, payments[1])],
  };
  // The orders table has no column for the two payments, so they are saved on
  // the split first and handed to the emails alongside the saved order.
  await deps.store.setPayments(split.id, input.payments);
  const { order } = await deps.orders.recordEvent(event.id, input);
  await deps.store.transition(split.id, ["first_held"], "paid");
  await notifyOrder({ store: deps.orders, mailer: deps.mailer }, { ...order, payments: input.payments });
}

/**
 * Applies a Stripe Checkout event for one half of a split order. Like the
 * ordinary order handler it is safe with repeated and out-of-order events, and
 * it throws when something could not be finished so that Stripe redelivers.
 */
export async function handleSplitEvent(event: Stripe.Event, deps: SplitEventDeps): Promise<{ handled: boolean }> {
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.expired") return { handled: false };
  const session = event.data.object as Stripe.Checkout.Session;
  const splitId = session.metadata?.split;
  const part = session.metadata?.part;
  if (!splitId || (part !== "1" && part !== "2")) return { handled: false };

  const split = await deps.store.get(splitId);
  if (!split) return { handled: false };
  // Only the sessions this split itself created may move it.
  const ours = part === "1" ? split.part1SessionId : split.part2SessionId;
  if (ours !== session.id) return { handled: false };

  if (part === "1") {
    if (event.type === "checkout.session.expired") {
      await deps.store.transition(split.id, ["started"], "cancelled");
    } else if (split.status === "cancelled") {
      // Paid after the split was cancelled: nothing will follow, so let the card go.
      await releaseHold(deps.stripe, idOf(session.payment_intent));
    } else {
      try {
        await ensureSecondSession(session, deps);
      } catch (err) {
        // Throwing makes Stripe deliver again, which is the retry. But a card
        // must not stay held for days behind a page that cannot be opened:
        // after ten minutes of failing, cancel and let the card go.
        const current = await deps.store.get(split.id);
        const now = (deps.now ?? (() => new Date()))();
        const stuck =
          current?.status === "first_held" &&
          !current.part2SessionId &&
          current.heldAt &&
          now.getTime() - current.heldAt.getTime() > GIVE_UP_OPENING_SECOND_MS;
        if (!stuck) throw err;
        console.error(`Split ${split.id}: payment 2 could not be opened, releasing the first card:`, err);
        await deps.store.transition(split.id, ["first_held"], "cancelled");
        await releaseHold(deps.stripe, current.part1PaymentId);
      }
    }
    return { handled: true };
  }

  if (event.type === "checkout.session.expired") {
    // The buyer never finished payment 2. Release the first card. Checked
    // against the saved status rather than "did this call cancel it", so a
    // redelivery finishes a release that failed part-way.
    await deps.store.transition(split.id, ["first_held"], "cancelled");
    const after = await deps.store.get(split.id);
    if (after?.status === "cancelled") await releaseHold(deps.stripe, after.part1PaymentId);
    return { handled: true };
  }

  await finalize(event, session, split, deps);
  return { handled: true };
}

/**
 * The buyer chose to cancel between the two payments: closes the second
 * payment page and releases the first card straight away, instead of leaving
 * the hold until that page expires. False when it is too late because the
 * second card has already been approved.
 */
export async function cancelSplit(id: string, deps: SplitDeps): Promise<boolean> {
  const split = await deps.store.get(id);
  if (!split) return true;
  if (split.status === "paid") return false;

  if (split.part2SessionId) {
    try {
      await deps.stripe.checkout.sessions.expire(split.part2SessionId);
    } catch (err) {
      // Expiring fails for a page that is no longer open. If that is because
      // the buyer just paid, the order is going through and must not be undone.
      const second = await deps.stripe.checkout.sessions.retrieve(split.part2SessionId);
      if (second.status === "complete") return false;
      if (second.status === "open") throw err;
    }
  }
  await deps.store.transition(split.id, ["started", "first_held"], "cancelled");
  await releaseHold(deps.stripe, split.part1PaymentId);
  return true;
}
