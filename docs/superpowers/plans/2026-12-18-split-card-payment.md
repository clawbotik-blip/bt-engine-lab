# Two-Card Split Payment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A buyer can pay one order with two credit cards through hosted Stripe Checkout, and is charged on both cards or on neither.

**Architecture:** A split is a database row (`SplitCheckout`) plus two manual-capture Checkout sessions, one per card. The Stripe webhook is the only place that captures money and records the order; browser redirects only move the buyer between the two Stripe pages. The second session's 31-minute expiry is the timer that releases the first card's hold, so no scheduled job is needed.

**Tech Stack:** Next.js 16 App Router, TypeScript, Stripe Node SDK 23, Prisma 6 (Postgres), zod, Vitest, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-18-split-card-payment-design.md`

## Global Constraints

- Two cards maximum. Cards only for split sessions: `allowed_payment_method_types: ["card"]`.
- Each card carries at least `5000` cents of the items subtotal; split is offered only when the items subtotal is `10000` cents or more.
- Both sessions use `payment_intent_data: { capture_method: "manual" }`.
- Capture and order recording happen only in the webhook, never in a page or redirect route.
- Both sessions carry `metadata.split` (the row id) and `metadata.part` (`"1"` or `"2"`), and **never** `metadata.cart`, so existing order handling ignores them.
- A split order is one `Order` row and one set of emails.
- Ordinary checkout must not change: every existing test stays green untouched, except where a task says to extend one.
- The feature is off unless `SPLIT_PAYMENT_ENABLED` is exactly `"true"` **and** the database and Stripe are configured.
- No custom card form. No amount from the browser is trusted beyond `firstCardCents`.
- Do **not** run `npm run db:push`: `.env.local` may point at the production database. The schema change is applied by the owner.
- Never print or log values from `.env.local`.
- Follow the existing style: doc comments that explain why, wording constants in `lib/store-copy.ts`, tests in `tests/*.test.ts` with in-memory stores and mocked Stripe.

## Review Focus

1. Buyer types an unusable amount ("abc", "-5", "2500.005", empty, more than the subtotal): the form shows a plain message and does not submit; the API rejects the same input with 400.
2. Cart changes (another tab) between opening the split form and submitting: the server re-prices and answers with a clear error instead of creating a session with a stale split.
3. Buyer reloads the "continue" link, or presses Back from payment 2: they land on the same open payment 2 page, never a second one.
4. "Continue" is called with a session id that is not a completed part-1 split session (an ordinary order's id, an unpaid session, junk): redirect to `/checkout/cancel`, nothing created.
5. Buyer cancels in one tab and pays card 2 in another: no card ends up charged alone.

Each is pinned by a test in the task that owns the code (Tasks 1, 3, 4, 4, 5).

---

## File Structure

| File | Responsibility |
|------|----------------|
| `lib/split.ts` (new) | Pure split rules shared by browser and server |
| `prisma/schema.prisma` | `SplitCheckout` model, `Order.payments` |
| `lib/server/split-store.ts` (new) | `SplitStore` interface and Prisma implementation |
| `lib/server/split-checkout.ts` (new) | `splitEnabled()`, session parameters for part 1 and part 2 |
| `lib/server/split-flow.ts` (new) | Start second session, finalize, release, cancel |
| `lib/server/checkout.ts`, `app/api/checkout/route.ts` | Accept `split` in the request and start part 1 |
| `app/checkout/split/continue/route.ts` (new) | Buyer returns from payment 1 → redirect to payment 2 |
| `app/checkout/split/[id]/page.tsx`, `app/api/checkout/split/cancel/route.ts` (new) | Back-out page and cancel action |
| `lib/server/orders.ts`, `app/api/webhooks/stripe/route.ts` | Route split events; `payments` on orders |
| `lib/server/email.ts`, `lib/server/email-template.ts` | Payments in order emails; attention alert |
| `app/checkout/success/page.tsx`, `app/admin/orders/page.tsx` | Show both payments |
| `components/cart/CartProvider.tsx`, `CartDrawer.tsx`, `app/layout.tsx` | Split control |
| `lib/store-copy.ts`, `lib/policies.ts`, `.env.example` | Wording and flag |

---

### Task 1: Split rules

**Files:** Create `lib/split.ts`; Test `tests/split.test.ts`

**Interfaces — Produces:**

```ts
export const SPLIT_MIN_PART_CENTS = 5000;
export function splitOffered(subtotalCents: number): boolean; // subtotal >= 2 * min
export type SplitCheck =
  | { ok: true; firstCents: number; secondCents: number }
  | { ok: false; reason: "not_offered" | "not_whole_cents" | "first_too_small" | "second_too_small" };
export function checkSplit(subtotalCents: number, firstCardCents: number): SplitCheck;
/** "2,500", "$2500.00", " 2500.5 " → cents; anything else → null. */
export function dollarsToCents(input: string): number | null;
export const SPLIT_REASON_MESSAGE: Record<Exclude<SplitCheck, { ok: true }>["reason"], string>;
```

- [ ] **Step 1: Write failing tests** in `tests/split.test.ts`:
  - `splitOffered(9999)` false, `splitOffered(10000)` true.
  - `checkSplit(418800, 250000)` → `{ ok: true, firstCents: 250000, secondCents: 168800 }`.
  - `checkSplit(418800, 4999)` → `first_too_small`; `checkSplit(418800, 413801)` → `second_too_small`; `checkSplit(418800, 418800)` → `second_too_small`; `checkSplit(418800, 500000)` → `second_too_small`; `checkSplit(418800, -5)` → `first_too_small`; `checkSplit(418800, 2500.5)` and `NaN` → `not_whole_cents`; `checkSplit(9000, 5000)` → `not_offered`.
  - Boundaries: `checkSplit(10000, 5000)` ok.
  - `dollarsToCents`: `"2,500"`→250000, `"$2500.00"`→250000, `" 2500.5 "`→250050, `"0.1"`→10; `"abc"`, `""`, `"-5"`, `"2500.005"`, `"1e3"`, `"12.3.4"` → null.
  - Every reason has a non-empty message.
- [ ] **Step 2:** `npx vitest run tests/split.test.ts` → fails (module missing).
- [ ] **Step 3: Implement.** `dollarsToCents` parses with a regex (`/^\$?\d{1,3}(,\d{3})*(\.\d{1,2})?$|^\$?\d+(\.\d{1,2})?$/` after trimming) and integer arithmetic, never `parseFloat * 100`. Messages name the $50.00 minimum.
- [ ] **Step 4:** run again → pass.
- [ ] **Step 5: Commit** `Add split payment rules`.

### Task 2: Data model and store

**Files:** Modify `prisma/schema.prisma`; Create `lib/server/split-store.ts`; Modify `lib/server/orders.ts`; Test `tests/split-store.test.ts`, extend `tests/orders.test.ts`

**Interfaces — Produces:**

```prisma
model SplitCheckout {
  id               String    @id @default(cuid())
  /// [{ sku, name, quantity, unitAmount }]
  items            Json
  subtotal         Int
  firstCardCents   Int
  hasFreight       Boolean   @default(false)
  /// "started" | "first_held" | "paid" | "cancelled"
  status           String    @default("started")
  stripeCustomerId String?
  part1SessionId   String?   @unique
  part1PaymentId   String?
  part2SessionId   String?   @unique
  part2PaymentId   String?
  part2Url         String?
  /// When the first card was held; fixes the second session's expiry.
  heldAt           DateTime?
  /// When the owner was alerted about a half-captured split.
  alertedAt        DateTime?
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt
}
// Order gains:  payments Json?   /// [{ sessionId, paymentIntentId, amount, brand, last4 }]
```

```ts
// lib/server/orders.ts
export interface OrderPayment { sessionId: string; paymentIntentId: string; amount: number; brand: string | null; last4: string | null }
// OrderInput and OrderRecord gain:  payments: OrderPayment[]   ([] for ordinary orders)

// lib/server/split-store.ts
export type SplitStatus = "started" | "first_held" | "paid" | "cancelled";
export interface SplitRecord { /* every column above, items typed OrderItem[] */ }
export interface SplitStore {
  create(data: { items: OrderItem[]; subtotal: number; firstCardCents: number; hasFreight: boolean }): Promise<SplitRecord>;
  get(id: string): Promise<SplitRecord | null>;
  setPart1Session(id: string, sessionId: string): Promise<void>;
  /** started → first_held, once. Returns the row as it stands afterwards (heldAt is set by the first caller only). */
  markFirstHeld(id: string, data: { stripeCustomerId: string; part1PaymentId: string }): Promise<SplitRecord>;
  setPart2Session(id: string, data: { sessionId: string; url: string }): Promise<void>;
  setPart2Payment(id: string, paymentId: string): Promise<void>;
  /** Moves to `to` only from one of `from`. True when this call made the move. */
  transition(id: string, from: SplitStatus[], to: SplitStatus): Promise<boolean>;
  markAlerted(id: string): Promise<boolean>; // true only the first time
}
export function prismaSplitStore(db: PrismaClient): SplitStore;
```

- [ ] **Step 1:** Add the model and `Order.payments` to the schema; run `npx prisma generate` (no `db push`).
- [ ] **Step 2: Failing tests.** In `tests/orders.test.ts`: an ordinary `checkout.session.completed` records `payments: []`; `orderRecordFromRow` maps a null `payments` column to `[]`. In `tests/split-store.test.ts`, against a hand-rolled fake of the Prisma delegate methods used (`create`, `findUnique`, `update`, `updateMany`): `markFirstHeld` called twice keeps the first `heldAt` and first payment id; `transition(id, ["first_held"], "cancelled")` returns true then false; `markAlerted` true then false.
- [ ] **Step 3: Implement.** Conditional moves use `updateMany({ where: { id, status: { in: from } } })` and check `count`. Add `payments` to `OrderInput`/`OrderRecord`/`toRecord`/`recordEvent` fields and `orderFromSession` (`[]`).
- [ ] **Step 4:** `npx vitest run tests/orders.test.ts tests/split-store.test.ts` → pass; `npx tsc --noEmit` → clean (fix the memory store in `tests/orders.test.ts` and any fixture that builds an `OrderRecord`).
- [ ] **Step 5: Commit** `Add split checkout table and order payments`.

### Task 3: Starting a split (payment 1 of 2)

**Files:** Create `lib/server/split-checkout.ts`; Modify `lib/server/checkout.ts`, `app/api/checkout/route.ts`, `lib/store-copy.ts`; Test `tests/split-checkout.test.ts`, extend `tests/checkout.test.ts`

**Interfaces — Consumes:** `checkSplit`, `SplitStore`, `CheckoutLine`, `SessionOptions`, `parcelShippingTotal`.

**Produces:**

```ts
// lib/server/checkout.ts — request schema gains, still .strict():
//   split: z.object({ firstCardCents: z.number().int().positive() }).strict().optional()
// and exports (moved out of buildSessionParams unchanged): shippingOption(...)

// lib/server/split-checkout.ts
export function splitEnabled(): boolean; // flag === "true" && getDb() && getStripe()
export const SPLIT_SECOND_SESSION_SECONDS = 31 * 60;
export function splitItemsSummary(items: OrderItem[]): string; // "SCO2W × 1, H2100-B × 2", cut to 300 chars at an item boundary
export function buildSplitPart1Params(split: SplitRecord, lines: CheckoutLine[], opts: SessionOptions): Stripe.Checkout.SessionCreateParams;
export function buildSplitPart2Params(split: SplitRecord, opts: { siteUrl: string }): Stripe.Checkout.SessionCreateParams;

// lib/store-copy.ts
export const SPLIT_PAYMENT_NOTICE = "You can split an order across two credit cards. Neither card is charged unless both are approved; a temporary hold may show on the first card until then.";
export const SPLIT_PART1_SUBMIT_NOTICE = "This is payment 1 of 2. Your card is held, not charged, until your second card is approved.";
export const SPLIT_PART2_SUBMIT_NOTICE = "This is payment 2 of 2. Both cards are charged once this card is approved.";
export const SPLIT_UNAVAILABLE_MESSAGE = "Paying with two cards isn't available right now. Please check out with one card or request a quote.";
```

Part 1 params: everything `buildSessionParams` sets for address, phone, tax ID, terms, automatic tax and shipping options (freight or parcel, same amounts), **except** — one line item `price_data` `{ unit_amount: split.firstCardCents, product_data: { name: "BT Engine Lab order — payment 1 of 2", description: splitItemsSummary(items), tax_code: PRODUCT_TAX_CODE }, tax_behavior: "exclusive" }`, quantity 1; `allowed_payment_method_types: ["card"]`; `payment_intent_data: { capture_method: "manual", metadata: { split: id, part: "1" } }`; `metadata: { split: id, part: "1", hasFreight }`; `custom_text.submit.message` = `SPLIT_PART1_SUBMIT_NOTICE` (followed by `FREIGHT_NOTICE` when freight); `success_url: ${siteUrl}/checkout/split/continue?session_id={CHECKOUT_SESSION_ID}`; `cancel_url: ${siteUrl}/checkout/cancel`.

Part 2 params: `mode: "payment"`; one line item for `split.subtotal - split.firstCardCents` named "… payment 2 of 2", same description and tax settings; `customer: split.stripeCustomerId`; `customer_update: { address: "auto", name: "auto" }`; `automatic_tax: { enabled: true }`; `billing_address_collection: "required"`; no shipping collection, no shipping options, no tax ID, no consent; cards only; manual capture with the same metadata shape, `part: "2"`; `custom_text.submit.message` = `SPLIT_PART2_SUBMIT_NOTICE`; `expires_at: floor(split.heldAt / 1000) + SPLIT_SECOND_SESSION_SECONDS` (throws if `heldAt` or `stripeCustomerId` is null); `success_url: ${siteUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`; `cancel_url: ${siteUrl}/checkout/split/${id}`.

Route behaviour when `split` is present: after `checkCart` succeeds → if `!splitEnabled()` → 400 `SPLIT_UNAVAILABLE_MESSAGE`; `checkSplit(itemsSubtotal, firstCardCents)` not ok → 400 with `SPLIT_REASON_MESSAGE[reason]`; else `store.create` → `sessions.create(part1Params)` → `store.setPart1Session` → `{ url }`. Items saved on the row come from the re-priced `lines` (`sku`, `name`, `quantity`, `unitAmount: item.price`).

- [ ] **Step 1: Failing tests.**
  - `tests/split-checkout.test.ts`: part 1 params for a parcel cart and a freight cart assert every field listed above with exact values, and that `metadata.cart` is absent; part 2 params likewise, including `expires_at` for a fixed `heldAt`; part 2 throws without `heldAt`. `splitItemsSummary` truncates at an item boundary.
  - `tests/checkout.test.ts` additions: request schema accepts `split.firstCardCents`, rejects `split: { firstCardCents: 1.5 }`, `split: { firstCardCents: 5000, extra: 1 }`; POST with split while the flag is off → 400 and `sessions.create` not called; with the flag on and a bad amount (`4999`, subtotal − `4999`) → 400 with the reason message; with a valid split → a row is created with re-priced items and one session with `metadata.part === "1"`; **a request without `split` produces byte-for-byte the same `sessions.create` argument as before** (snapshot the existing params before changing code); a split whose cart contains an invalid SKU fails as an ordinary cart does and creates no row (Review Focus 2).
- [ ] **Step 2:** run both files → new tests fail.
- [ ] **Step 3: Implement.** Mock seam for the store in the route: the route calls `prismaSplitStore(getDb()!)`; tests mock `@/lib/server/split-store` and `@/lib/server/db`.
- [ ] **Step 4:** run both files → pass.
- [ ] **Step 5: Commit** `Start split checkout with a held first payment`.

### Task 4: From payment 1 to payment 2

**Files:** Create `lib/server/split-flow.ts`, `app/checkout/split/continue/route.ts`; Test `tests/split-flow.test.ts`, `tests/split-continue-route.test.ts`

**Interfaces — Produces:**

```ts
export interface SplitDeps { store: SplitStore; stripe: Stripe; siteUrl: string }
/**
 * Given a completed part-1 session, holds the split and returns the URL of the
 * one second session. Safe to call from the redirect and the webhook at once.
 * Returns null when the session is not a held part-1 payment for a known split.
 */
export async function ensureSecondSession(session: Stripe.Checkout.Session, deps: SplitDeps): Promise<{ url: string; split: SplitRecord } | null>;
```

Rules for `ensureSecondSession`:
1. `session.metadata.split` and `part === "1"`, `session.status === "complete"`, split row exists and `row.part1SessionId === session.id`; otherwise `null`.
2. Retrieve the PaymentIntent; its `status` must be `requires_capture`; otherwise `null`.
3. If the row is `paid` or `cancelled` → `null` (the route sends the buyer to the outcome page).
4. `markFirstHeld` (idempotent) → if `part2Url` already stored, return it.
5. `customers.update(customerId, { shipping: { name, address } })` from `session.collected_information.shipping_details`.
6. `sessions.create(buildSplitPart2Params(row, …), { idempotencyKey: "split-" + id + "-part2" })` → `setPart2Session` → return.

Continue route (`GET`): validate `session_id` with the same regex the success page uses; retrieve; `ensureSecondSession`; redirect (303) to the URL. Row `paid` → redirect to `/checkout/success?session_id=<part2SessionId>`; row `cancelled` or anything else falsy → redirect to `/checkout/cancel`. Never throws to the browser: on a Stripe error redirect to `/checkout/split/<id>` when the id is known, else `/checkout/cancel`.

- [ ] **Step 1: Failing tests** with an in-memory `SplitStore` and a mocked Stripe:
  - happy path creates exactly one session with the part-2 params and the idempotency key, and updates the customer's shipping first;
  - a second call (reload, or webhook after redirect) returns the stored URL and creates nothing (Review Focus 3);
  - two concurrent calls → both resolve to the same URL, `expires_at` identical in both `create` calls;
  - returns `null`, creating nothing, for: no split metadata (ordinary order), `part: "2"`, `status: "open"`, PaymentIntent `succeeded` or `requires_payment_method`, unknown split id, session id not matching the row (Review Focus 4);
  - route: junk `session_id` → 303 `/checkout/cancel`; paid row → success URL; Stripe throwing → no 500.
- [ ] **Step 2:** run → fail. **Step 3:** implement. **Step 4:** run → pass.
- [ ] **Step 5: Commit** `Open the second payment once the first card is held`.

### Task 5: Charging both cards, releasing, cancelling

**Files:** Modify `lib/server/split-flow.ts`, `lib/server/orders.ts`, `app/api/webhooks/stripe/route.ts`, `lib/server/email.ts`; Create `app/api/checkout/split/cancel/route.ts`, `app/checkout/split/[id]/page.tsx`, `app/checkout/split/[id]/CancelSplitButton.tsx`; Test extend `tests/split-flow.test.ts`, `tests/orders.test.ts`, `tests/webhook-route.test.ts`, new `tests/split-cancel-route.test.ts`

**Interfaces — Produces:**

```ts
// lib/server/split-flow.ts
export interface SplitEventDeps extends SplitDeps { orders: OrderStore; mailer: Mailer }
/** Handles checkout.session.completed / .expired for sessions that carry metadata.split. */
export async function handleSplitEvent(event: Stripe.Event, deps: SplitEventDeps): Promise<{ handled: boolean }>;
/** Buyer chose "Cancel this order". True when the hold was released (or there was none). False when the order is already paid. */
export async function cancelSplit(id: string, deps: SplitDeps): Promise<boolean>;

// lib/server/email.ts — Mailer gains:
splitNeedsAttention(split: SplitRecord, detail: string): Promise<void>; // sales inbox only
```

`handleStripeEvent` (orders.ts) is unchanged except that it returns `{ handled: false }` first thing for any session with `metadata.split`. The webhook route calls `handleSplitEvent` when `event.data.object.metadata?.split` is set and the type is `checkout.session.completed` or `checkout.session.expired`, otherwise `handleStripeEvent` as today.

`handleSplitEvent` rules:
- **part 1 completed:** `ensureSecondSession`. No order, no email.
- **part 1 expired:** `transition(["started"], "cancelled")`.
- **part 2 expired:** release — `transition(["first_held"], "cancelled")`; if it moved, cancel the part-1 PaymentIntent when its status is `requires_capture`.
- **part 2 completed (finalize):**
  1. Row `paid` → make sure the order exists and is notified (same lookup/notify path as ordinary orders), return.
  2. `setPart2Payment`. Retrieve both PaymentIntents with `expand: ["latest_charge"]`.
  3. If payment 1 is `canceled` (cancelled in another tab): cancel payment 2 if `requires_capture`, `transition` to `cancelled`, `splitNeedsAttention` once (`markAlerted`), return handled. **No card is charged** (Review Focus 5).
  4. Capture each payment whose status is `requires_capture`; skip `succeeded`. Any other status, or a capture error, after one payment is already `succeeded`: `splitNeedsAttention` once, then throw (Stripe redelivers). Before any capture has succeeded: just throw.
  5. Build one `OrderInput`: `stripeSessionId` = part-2 session id; customer id, email, name, phone and shipping address from the part-1 session; `items` from the row; `subtotal`, `tax`, `shipping`, `total` = sums of the two sessions' `amount_subtotal`, `total_details.amount_tax`, `total_details.amount_shipping`, `amount_total`; `payments` = both, with `brand`/`last4` from `latest_charge.payment_method_details.card`; `status: "paid"`. `orders.recordEvent(event.id, input)` → notify (`orderPaid`) → `transition(["first_held"], "paid")`.
- Export the existing `notify` from orders.ts for reuse rather than copying it.

`cancelSplit`: row missing → true. `paid` → false. Else expire the part-2 session if one exists and is open (if Stripe reports it already complete → return false, do nothing else); `transition(["started","first_held"], "cancelled")`; cancel payment 1 when `requires_capture`.

Back-out page (`/checkout/split/[id]`, `force-dynamic`, `robots: noindex`): reads the row. `first_held` with a `part2Url` → heading "Your second payment isn't finished", text "No card has been charged. Your first card is on hold until you finish or cancel.", a link "Return to payment 2 of 2" (`part2Url`) and `CancelSplitButton` ("Cancel this order") which POSTs `{ id }` to `/api/checkout/split/cancel` and then goes to `/checkout/cancel`. `paid` → redirect to the success page. Anything else → redirect to `/checkout/cancel`. Cancel route: zod `{ id: string }` strict; 200 `{ cancelled: boolean }`; 400 on bad input; 503 when not configured.

- [ ] **Step 1: Failing tests** (in-memory stores, mocked Stripe and mailer):
  - part 1 completed → no order, no email, second session exists;
  - part 2 completed → both captured, **one** order with summed totals (use part 1: subtotal 250000, shipping 2500, tax 21969; part 2: subtotal 168800, tax 14686 → subtotal 418800, shipping 2500, tax 36655, total 457955), two `payments` with brand and last4, `orderPaid` once, row `paid`;
  - the same event delivered twice → still one order, one email, captures not repeated;
  - capture of payment 1 throws after payment 2 succeeded → throws, `splitNeedsAttention` once across two deliveries, no order; a later delivery where both are `succeeded` records the order;
  - capture throws before anything succeeded → throws, no alert;
  - part 2 expired → payment 1 cancelled, row `cancelled`, no order, no email; delivered twice → cancel called once;
  - part 1 webhook arriving after part 2 completed → no-op;
  - payment 1 already `canceled` when part 2 completes → payment 2 cancelled, nothing captured, alert sent;
  - `cancelSplit`: releases a held split; returns false and cancels nothing when the second session is already complete or the row is `paid`;
  - `tests/orders.test.ts`: an event whose session has `metadata.split` and also `metadata.cart` is not handled by `handleStripeEvent`;
  - `tests/webhook-route.test.ts`: a split event is routed to the split handler; an ordinary event still goes to the order handler.
- [ ] **Step 2:** run → fail. **Step 3:** implement. **Step 4:** `npx vitest run` → all pass.
- [ ] **Step 5: Commit** `Charge both cards together and release abandoned holds`.

### Task 6: Showing both payments

**Files:** Modify `lib/server/email-template.ts`, `lib/server/email.ts`, `app/checkout/success/page.tsx`, `app/admin/orders/page.tsx`; Test extend `tests/email-template.test.ts`, `tests/email.test.ts`

- [ ] **Step 1: Failing tests.** Buyer and sales emails for an order with two payments contain, in text and HTML, a "Paid with two cards" block with one line per payment in the form `Visa ending 4242 — $2,744.69`; an order with `payments: []` renders exactly as before (compare with output captured before the change). `splitNeedsAttention` sends one email to the sales inbox whose subject starts "Action needed: split payment" and whose body names both PaymentIntent ids and the detail; it is skipped without error when email is not configured.
- [ ] **Step 2:** run → fail.
- [ ] **Step 3: Implement.** Brand is title-cased; a missing brand or last4 prints "Card". Success page: when the session has `metadata.split`, load the row (via `getDb`) and the part-1 session, show the row's items and the summed subtotal, shipping, tax and total, and the line "Paid with two cards"; if the row is not yet `paid`, the paragraph reads "Both cards are approved. Your receipt is on its way." Ordinary sessions render as today. Admin orders page: under the total, `2 cards` with each `brand ••last4 amount` when `payments.length > 1`, and the intro sentence gains "A split order has two payments to refund."
- [ ] **Step 4:** run → pass. **Step 5: Commit** `Show both payments in emails, confirmation and admin`.

### Task 7: The cart control and site wording

**Files:** Modify `components/cart/CartProvider.tsx`, `components/cart/CartDrawer.tsx`, `app/layout.tsx`, `lib/policies.ts`, `.env.example`; Create `components/cart/SplitPaymentForm.tsx`; Test extend `tests/compliance.test.ts` if it checks policy wording

**Interfaces:** `CartProvider` gains prop `splitEnabled: boolean` (from `splitEnabled()` in the layout) and context fields `splitEnabled: boolean` and `checkout(split?: { firstCardCents: number }): Promise<void>` (adds `split` to the POST body when given).

- [ ] **Step 1:** `SplitPaymentForm` — shown under the Checkout button only when `splitEnabled && splitOffered(subtotal)`. Collapsed: a text button "Pay with two cards". Expanded: a labelled dollar input "Amount on first card" (`inputMode="decimal"`), a live "Second card" amount, the line "Sales tax is added to each payment. Shipping is added to the first." (omit the second sentence when the cart has freight), the validation message from `SPLIT_REASON_MESSAGE` (or "Enter an amount in dollars, like 2500.00" when `dollarsToCents` is null) with `role="alert"`, and a primary button "Continue with two cards" that is disabled while `pending` and calls `checkout({ firstCardCents })` only when `checkSplit` is ok. `SPLIT_PAYMENT_NOTICE` in small print beneath. Match the drawer's existing classes; inputs get the same focus ring as the buttons.
- [ ] **Step 2:** Add `SPLIT_PAYMENT_NOTICE` as a sentence in the Terms of Sale payment section in `lib/policies.ts`, after the payment-methods sentence. Add `SPLIT_PAYMENT_ENABLED=` to `.env.example` with a one-line comment.
- [ ] **Step 3:** `npx vitest run && npm run lint && npx tsc --noEmit` → all clean.
- [ ] **Step 4:** Start the dev server with the flag on; in the browser confirm: the control is hidden under $100.00, shown above; typing `abc`, `10`, and the full subtotal each show the right message and do not submit; a valid amount shows the right remainder (Review Focus 1). With the flag off the control is absent.
- [ ] **Step 5: Commit** `Add the pay-with-two-cards control to the cart`.

### Task 8: Prove it against Stripe test mode

No code unless a proof fails. Requires test-mode keys (`sk_test_…`) and a database with the new table; if either is missing, stop and report which, without changing anything.

- [ ] **Step 1:** Confirm the key in use is a test key by its prefix only (do not print it). If it is a live key, stop here.
- [ ] **Step 2:** Walk one parcel order through both payments with Stripe's published test cards (`4242 4242 4242 4242`, then `5555 5555 5555 4444`). Confirm in Stripe: both PaymentIntents `requires_capture` after the pages, both `succeeded` after the webhook; payment 2's tax is calculated at payment 1's shipping address and the address could not be edited; one order row, one email.
- [ ] **Step 3:** Abandon payment 2 → use "Cancel this order" → payment 1 is `canceled`.
- [ ] **Step 4:** Decline on payment 2 (`4000 0000 0000 0002`) → retry with a good card on the same page → order completes.
- [ ] **Step 5:** `npm run build` → succeeds. Record the results, including anything Stripe did differently from the plan, in the hand-back to the owner.

## Owner steps (not done by the builder)

1. `npm run db:push` against the production database (adds one table and one nullable column).
2. In the Stripe dashboard, add `checkout.session.expired` to the webhook endpoint's events.
3. Check whether Stripe's own receipt emails ("Successful payments" under customer emails) are switched on. If they are, a split buyer gets two Stripe receipts, one per card, on top of the site's single order email. The site cannot turn this off per order; the owner either accepts that or switches the setting off for all orders.
4. Set `SPLIT_PAYMENT_ENABLED=true` in the hosting environment when ready to go live.
