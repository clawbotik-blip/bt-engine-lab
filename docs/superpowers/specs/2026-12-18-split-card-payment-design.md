# BT Engine Lab — pay for one order with two credit cards (design)

Date: 2026-12-18 · Branch: `feature/split-card-payment` · Status: awaiting owner approval

## Intent

The owner wants a buyer to be able to split the payment for one order between
different credit cards on the website. Why, as I read it (my reading, not stated by
the owner): orders run from a few hundred dollars to about $18,000, and a single card
limit can stop a lab or a small company from buying online.

## Goals

- A buyer can choose, in the cart, to pay one order with two credit cards and decide
  how much goes on the first card.
- Nobody is ever left half-charged: either both cards are charged, or neither is.
- A split order ends up as **one** order: one row in `/admin/orders`, one
  confirmation email to the buyer, one notification to the sales inbox.
- Ordinary single-payment checkout (card or ACH) behaves exactly as it does today.

## Non-goals

- More than two cards (my call; the owner was offered this cap and did not object).
- Splitting with a bank transfer (ACH). A bank debit cannot be held, so split is
  cards only.
- Splitting between two different buyers with separate receipts. Both cards are paid
  in one browser visit, under one buyer email and one shipping address.
- Pay-over-time lenders (Affirm, Klarna) and deposits. Offered, not chosen.
- Refund handling in the site. Refunds stay in the Stripe dashboard; a split order
  has two payments to refund there.

## Anti-goals

- One card charged and the other not. This is the failure that matters most.
- A hold left on the first card for days because the buyer walked away.
- Two orders, or two sets of emails, for one split purchase.
- A custom card form. Card data still never touches this site.
- Trusting an amount from the browser beyond "how much on card 1"; the server
  re-prices the cart and checks the split against it.
- Any change in behaviour for buyers who do not choose to split.

## Current state (what the builder starts from)

- `POST /api/checkout` (`app/api/checkout/route.ts`) validates and re-prices the cart
  (`checkCart`), then creates one hosted Stripe Checkout session from
  `buildSessionParams` in `lib/server/checkout.ts`: `mode: "payment"`, automatic tax,
  US shipping address, required billing address, phone, tax ID collection, required
  terms consent, `allowed_payment_method_types: ["card", "us_bank_account"]`,
  `customer_creation: "always"`, metadata `cart` and `hasFreight`.
- Shipping: parcel orders charge a fixed shipping amount as a shipping option; an
  order with a freight item charges $0 at checkout and freight is invoiced later.
- Every product uses the same tax code (`PRODUCT_TAX_CODE` in `lib/tax.ts`).
- `POST /api/webhooks/stripe` → `handleStripeEvent` in `lib/server/orders.ts`. It
  handles `checkout.session.completed` / `async_payment_succeeded` /
  `async_payment_failed` for sessions that carry `metadata.cart`, saves an `Order`
  keyed by `stripeSessionId` (Prisma, Postgres; `prisma/schema.prisma`), records the
  event id in `ProcessedEvent`, and sends emails through `Mailer`
  (`lib/server/email.ts`, templates in `lib/server/email-template.ts`).
- The cart lives in the browser (`components/cart/CartProvider.tsx`,
  `CartDrawer.tsx`); `checkout()` posts `{ items: [{ sku, quantity }] }` and
  redirects to the returned URL. The request schema is `.strict()`.
- After payment Stripe returns the buyer to `/checkout/success?session_id=…`, which
  clears the cart; `/checkout/cancel` is the back-out page.
- Site wording that must match everywhere lives in `lib/store-copy.ts`
  (`PAYMENT_METHODS_NOTICE`); policy text is in `lib/policies.ts`.
- Tests: Vitest, in `tests/` (`checkout.test.ts`, `orders.test.ts`,
  `webhook-route.test.ts`, `cart.test.ts`, `email-template.test.ts`). `OrderStore`
  is the seam that lets event handling be tested without a database.
- The Stripe account is live and taking real orders. There is no scheduled job
  (cron) in the project.

## Approaches considered

**A. Stripe's checkout page, one card after another — chosen by the owner.** The
buyer goes through the hosted page once per card. Each payment is a hold; both are
charged only when both are approved. Tax, addresses, tax ID, terms and emails keep
working. Cost: the buyer sees the Stripe page twice, and an abandoned second payment
has to time out and release the first hold.

**B. A checkout page on the site with several card fields.** Smoothest for the
buyer, but replaces hosted checkout: sales tax, address and tax ID collection, terms
acceptance and the payment form would all be rebuilt and retested against live
payments. Rejected as far more to build and far more to get wrong.

**C. First card at checkout, the balance by emailed payment link.** Smallest build,
but the first card is really charged with no guarantee the balance is ever paid, so
it produces exactly the half-paid order the owner would have to chase or refund.

## Design

### What the buyer sees

1. **Cart.** Under the Checkout button, a "Pay with two cards" control (card
   payments only). It opens a small form:

   ```
   Pay with two cards
   Amount on first card   [ $ 2,500.00 ]
   Second card            $1,688.00
   Sales tax is added to each payment. Shipping is added to the first.
   [ Continue with two cards ]
   ```

   The amount being split is the items subtotal. The second amount is always the
   remainder, shown live. Each card must carry at least $50.00 (my call), so split
   is offered only when the items subtotal is $100.00 or more.
2. **Stripe page, payment 1 of 2.** One line, "BT Engine Lab order — payment 1 of 2",
   with a description listing the items (model numbers and quantities). The buyer
   enters email, shipping address, phone, optional tax ID, accepts the terms, and
   pays with the first card. Shipping (parcel) is charged here; tax is added by
   Stripe. A note on the page says the card is only charged once the second card
   is also approved.
3. **Straight on to the Stripe page, payment 2 of 2.** Same email and shipping
   address, not editable. The buyer enters the second card and its billing address.
   A declined card can be retried, or swapped for another, on that page.
4. **Confirmation.** The usual success page, and one order email listing both
   payments (card brand, last four digits, amount each).
5. **Backing out of payment 2.** A page that says no card has been charged and
   offers "Return to payment 2 of 2" or "Cancel this order". Cancelling releases
   the hold on the first card at once. Doing nothing releases it automatically when
   the second payment page expires (30 minutes, the shortest Stripe allows).

### Rules

- **Hold, then charge.** Both sessions are created with manual capture
  (`payment_intent_data.capture_method: "manual"`) and cards only. Capture happens
  once, on the server, after the second session completes and both payments are
  confirmed to be in the "authorised, awaiting capture" state.
- **The webhook decides, not the browser.** Charging both cards and recording the
  order is driven by Stripe's `checkout.session.completed` webhook for payment 2.
  The browser redirects only move the buyer along.
- **The second payment page is created as soon as the first card is held**, by
  whichever happens first: the buyer arriving back from payment 1, or the webhook
  for payment 1. Both use the same idempotency key so there is only ever one. This
  means there is always a second session whose expiry acts as the timer for
  releasing the first hold, even if the buyer closes the browser after payment 1 —
  no scheduled job is needed.
- **Release.** `checkout.session.expired` for payment 2, or the buyer choosing
  "Cancel this order", cancels the first payment (releases the hold) and marks the
  split as cancelled. No order is recorded and no email is sent.
- **Same destination for tax.** Payment 2 is taxed at the shipping address given in
  payment 1, and the buyer cannot change it there. It reuses the Stripe customer
  created by payment 1.
- **Split sessions are not ordinary orders.** Both carry `metadata.split` (the split
  record's id) and `metadata.part` ("1" or "2"). The existing order handling must
  ignore them, so payment 1 alone never creates an order or sends an email.
- **One order.** After both captures succeed, one `Order` is saved with the summed
  subtotal, tax, shipping and total, the items as re-priced by the server when the
  split started, and the two payments. The order emails and the admin orders page
  show both payments.
- **Server-side checks when a split starts:** the normal cart validation, then the
  first-card amount must be a whole number of cents, at least 5000, and leave at
  least 5000 for the second card. Split requires the database to be configured; if
  it is not, the split control is not offered and the API refuses it.
- **Unchanged for split orders:** freight is still invoiced later; tax ID and terms
  acceptance are collected on payment 1 only.

### Data

- New table `SplitCheckout`: id, the re-priced items (same shape as `Order.items`),
  items subtotal, first-card amount, `hasFreight`, the Stripe customer id, session
  id and payment-intent id for each part, status
  (`started` → `first_held` → `paid`, or `cancelled`), timestamps.
- `Order` gains an optional `payments` JSON field:
  `[{ sessionId, paymentIntentId, amount, brand, last4 }]`. Empty for ordinary
  orders. `stripeSessionId` for a split order holds the payment 2 session id, which
  is the one the success page receives.

### Failure handling

- **Card 2 declined or abandoned:** covered by Release above. Nothing is charged.
- **Capture of one payment fails after the other succeeded** (rare; the money was
  already authorised): the webhook answers with an error so Stripe redelivers, and
  the handler is safe to re-run (a payment already captured is skipped). If the
  split is still not fully captured when a redelivery finds it in that state, the
  sales inbox gets an alert email naming both payments, so the owner can finish or
  refund it in the Stripe dashboard.
- **Events out of order or delivered twice:** every step is idempotent, in the same
  style as the existing `ProcessedEvent` + status rules.
- **Buyer reloads or revisits the "continue" link:** they get the same open payment
  2 page, or the outcome page if the split is already paid or cancelled.

### Site wording

- `lib/store-copy.ts`: one new notice, used in the cart and added to the Terms of
  Sale payment section: an order can be split across two credit cards; neither card
  is charged unless both are approved; a temporary hold may show on the first card.
- No change to `PAYMENT_METHODS_NOTICE`.

## My calls (not decided by the owner — say if any is wrong)

1. Two cards maximum.
2. Each card carries at least $50.00.
3. The buyer splits the items subtotal; tax is added to each payment by Stripe and
   parcel shipping goes on the first card. So the first card is charged its share
   plus shipping plus tax, shown exactly on the Stripe page before paying.
4. Because tax is worked out per payment, the two tax amounts can differ from a
   single-payment order's tax by a cent.
5. The Stripe page shows one summary line per payment rather than the full item
   list; the items are named in its description and listed in the order email.
6. The second payment page expires after 30 minutes.
7. Split is available for freight orders too.

## Left to the builder

- Exact UI of the split control in the cart drawer, in the site's existing style.
- Route names for the "continue" step and the back-out page.
- How payment 2 is pinned to payment 1's shipping address in Stripe (saving it on
  the customer before creating session 2 is the expected way). **Must be proven in
  Stripe test mode**, along with: that a manual-capture Checkout session reports its
  payment as awaiting capture, and that automatic tax is recorded correctly when the
  held payments are captured.
- How card brand and last four are read for the email.
- Test coverage, written first, for: split validation, session parameters for each
  part, ordinary sessions unchanged, payment 1 never creating an order, capture and
  single order on payment 2, release on expiry and on cancel, re-delivery and
  out-of-order events, partial-capture alert.

## Rollout

- The schema change needs `npm run db:push` against the production database; that
  step is the owner's to approve.
- Build and prove on Stripe test keys first. The feature ships behind an
  environment flag (`SPLIT_PAYMENT_ENABLED`), off by default, so it can be merged
  and deployed before it is switched on for live buyers.
- The webhook endpoint in the Stripe dashboard must also send
  `checkout.session.expired`; today it may only send the three order events.
