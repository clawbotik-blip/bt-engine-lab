# BT Engine Lab — direct purchase with Stripe (design)

Date: 2026-12-15 · Branch: `feature/stripe-store` · Status: awaiting owner approval

## Intent

The site is quote-only today: every product ends in "Request a Quote". The owner wants
buyers to be able to pay for priced items directly on the site through Stripe, while
quote requests stay available as the fallback for unpriced items and for buyers who
prefer a quote. Buyers are labs, universities and biotech companies (B2B), who often
pay by ACH and need tax IDs on receipts.

## Goals

- A buyer can add a priced item to a cart and pay through hosted Stripe Checkout
  (card or ACH), with sales tax calculated by Stripe Tax.
- Each paid order is stored, and emailed to the buyer and to the sales inbox.
- Quote requests keep working exactly as they do now.
- The owner can see orders at `/admin/orders`.

## Non-goals (first version)

- Customer accounts / login, order history for buyers.
- Stock tracking or inventory decrement (`inStock` is a manually set flag).
- International shipping (US only).
- Automatic freight pricing or carrier integration.
- Refund handling in the site (done in the Stripe dashboard).
- Purchase-order checkout (the quote form covers it).

## Anti-goals

- A price sent by the browser is never trusted. The server re-prices every cart.
- A quote-only item can never be bought, in the UI or by calling the API directly.
- No invented prices: prices approved by owner from MSRP / distributor research, see `docs/price-proposal.csv`. Products without an approved price stay quote-only.
- No secret key in any client bundle.
- No custom card form; card data never touches this site.

## Current state (what the builder starts from)

- Next.js 16.2.4 (App Router), React 18, TypeScript, Tailwind 3, framer-motion, zod.
  README says "Next.js 14"; `package.json` is the truth.
- Product data: `lib/products.ts` — `categories` (6) and `products` (12), plus helper
  functions. Imported by `app/page.tsx`, `app/sitemap.ts`, `app/products/page.tsx`,
  `app/products/[slug]/page.tsx`, `app/solutions/proteomics/page.tsx`,
  `components/CategoryCard.tsx`, `components/ProductCard.tsx`,
  `components/FilterSidebar.tsx`.
- `Product.category` is the catalog section display name ("Lab Equipment") and
  `categorySlug` drives the listing filter (`?category=`).
- Only the 4 incubator series (`inc-001`…`inc-004`) have prices, in
  `models: IncubatorModel[]` with `sku_115v`/`price_115v_usd` and
  `sku_230v`/`price_230v_usd` (whole dollars). Range $4,188–$17,976. The product page
  renders them as a "Models & Pricing" table with a per-row quote link.
- The other 8 products have no price.
- Quote flow: `components/QuoteForm.tsx` → `POST /api/quote` → forwards JSON to
  `QUOTE_WEBHOOK_URL` if set. No email sending, no database.
- Deployed on Vercel from `main` (`bt-engine-lab.vercel.app`, `www.btenginelab.com`).
- Local dev runs on port 3001 on the owner's machine (3000 is used by another site).

## Approaches considered

1. **Hosted Stripe Checkout + own cart + own orders table (chosen).** The site owns
   the catalog, cart and order record; Stripe owns payment, tax, address and receipt.
   Chosen by the owner's spec: least PCI exposure, ACH and tax IDs come built in, and
   the existing catalog and design stay as they are.
2. **Stripe Payment Links per item.** No server code, but no multi-item cart, no
   server-side check of quote-only items, and ~60 links to maintain. Rejected.
3. **Move the catalog to a store platform (Shopify etc.).** Full store features, but
   replaces the site the owner already has and the quote flow. Rejected.

Freight (owner decision, 2026-12-15): **freight is billed after the order.** The other
options were a flat freight rate (one number cannot fit a 1.8 and a 58 cu.ft unit) and
blocking checkout for freight items (nothing would be buyable at launch).

Further owner decisions (2026-12-15):

- **Freight is collected by invoice.** Once the carrier quote is known, the owner
  sends the buyer a Stripe invoice from the Stripe dashboard. The site does not save
  payment methods for later charges and does not track freight amounts. To make
  invoicing possible, the Checkout Session sets `customer_creation: "always"` so every
  order has a Stripe Customer.
- **Freight refusal: full refund before shipping.** A buyer who does not accept the
  freight quote can cancel for a full refund any time before the unit ships. This
  sentence appears in the cart drawer freight notice, the Checkout `custom_text`, the
  success page, the buyer's confirmation email, and the placeholder Shipping and
  Returns pages. Refunds are issued by the owner in the Stripe dashboard.
- **Tax-exempt buyers go through a quote.** Checkout charges sales tax to everyone.
  The cart drawer and buyable product pages show: "Tax-exempt or buying for resale?
  Request a quote." linking to `/request-quote`. No exemption handling online.

## Design

### Product model (`lib/products.ts`)

Add to `Product`:

- `purchaseMode: "buy" | "quote" | "both"`
- `goodsType: "equipment" | "consumables"` — the spec called this `category`; that
  name is taken by the catalog section, so it is `goodsType` (builder's call, stated
  to the owner).
- `shippingClass: "parcel" | "freight"`
- `inStock: boolean`, `leadTimeDays?: number`
- `currency: "usd"` (default)
- `price?: number` — cents, for single-price products
- `variants?: ProductVariant[]` — `{ sku, label, price (cents) }`

Incubators: each `models` row yields two variants (115V and 230V), derived by a helper
from the existing `models` data rather than typed twice, so the pricing table and the
store cannot disagree. Prices convert dollars → cents.

Defaults: incubators → `purchaseMode: "both"`, `goodsType: "equipment"`,
`shippingClass: "freight"`, `inStock: true`, `leadTimeDays` unset (owner has not given
lead times; UI shows nothing when unset). The 8 unpriced products →
`purchaseMode: "quote"`; `goodsType` set by catalog section (Consumables & Reagents,
Sample Prep, MS accessories consumable items → "consumables", `parcel`; instruments →
"equipment", `freight`). When the owner later adds a price to a consumable it becomes
`"buy"`.

A single lookup, `getPurchasable(sku)`, returns `{ productId, sku, name, price,
currency, shippingClass }` or `undefined`. It returns `undefined` for anything whose
product is `"quote"`, has no price, or has `inStock: false`. The cart UI and
`/api/checkout` both use it. An out-of-stock item therefore cannot be bought online;
its page shows "Out of stock online" and keeps "Request a Quote" (builder's call).

### Cart

- Client-side React context + `localStorage` (key `btel-cart-v1`), lines are
  `{ sku, quantity }` only — names and prices are always looked up, never stored.
- Slide-out drawer from the right, opened by a cart icon with count in
  `components/Navbar.tsx` and after "Add to Cart". Quantity − / + (1–99), remove,
  subtotal, "Checkout" button, and the line "Sales tax calculated at checkout".
- If the cart holds any freight item, the drawer shows: "Freight is quoted and billed
  separately after your order."
- Unknown or no-longer-buyable SKUs in stored carts are dropped on load.

### Storefront

- Product page (`app/products/[slug]/page.tsx`):
  - Variant products: each row of the Models & Pricing table gets "Add to Cart" for
    115V and for 230V. The existing per-row quote link stays.
  - Single-price products: "Add to Cart" and "Buy Now" (Buy Now = add, then go
    straight to checkout).
  - "Request a Quote" stays visible for `"quote"` and `"both"`.
- Listing (`ProductCard`, `app/products/page.tsx`, `FilterSidebar`): card shows the
  price, "From $4,188" for variant products, or "Quote only". New filter
  "Available to buy online" (`?buyable=1`).
- Keep the existing design tokens and components. No new decorative elements.

### Checkout — `POST /api/checkout`

Body `{ items: [{ sku, quantity }] }`, validated with zod. For each line call
`getPurchasable`; if any SKU is unknown or quote-only, respond 400 naming it and create
nothing. Then create a Checkout Session:

- `customer_creation: "always"` (so freight can be invoiced to the buyer later).
- `mode: "payment"`, `line_items` from the Stripe price id in
  `lib/stripe-prices.json` when present for that SKU **and** its amount matches,
  otherwise `price_data` built from the server's price.
- `automatic_tax: { enabled: true }`. Prices are tax-exclusive
  (`tax_behavior: "exclusive"`). Every line carries the tax code from one constant,
  `PRODUCT_TAX_CODE` (default `txcd_99999999`, general tangible goods), used by both
  the sync script and the `price_data` fallback so the two paths cannot tax
  differently. The right code is the owner's accountant's call (go-live checklist).
- `shipping_address_collection: { allowed_countries: ["US"] }`
- `shipping_options`: if the cart has any freight item → one option, $0,
  display name "Freight — quoted and billed separately". Otherwise → one flat
  parcel rate from env `PARCEL_SHIPPING_CENTS` (default 1500; placeholder until the
  owner gives a real rate — flagged for the owner).
- `billing_address_collection: "required"`, `phone_number_collection: { enabled: true }`
- `tax_id_collection: { enabled: true }`, `allow_promotion_codes: true`
- `payment_method_types: ["card", "us_bank_account"]`
- `consent_collection: { terms_of_service: "required" }`
- `custom_text` on the submit area repeating the freight notice when freight applies.
- `metadata.cart`: compact `sku:qty` list (within Stripe's 500-char limit; if longer,
  truncate metadata and rely on line items).
- `success_url: /checkout/success?session_id={CHECKOUT_SESSION_ID}`,
  `cancel_url: /checkout/cancel`.

Returns `{ url }`; the client redirects.

### After payment

- `/checkout/success`: server component retrieves the session (line items, totals,
  tax, shipping) and shows the order summary; clears the cart client-side. For ACH it
  says payment is processing. Freight orders show the freight notice.
- `/checkout/cancel`: message + reopens the cart; cart is kept.
- `POST /api/webhooks/stripe`: reads the raw body, verifies with
  `STRIPE_WEBHOOK_SECRET`. Handles:
  - `checkout.session.completed` → upsert order; status `paid` if
    `payment_status === "paid"`, else `pending` (ACH).
  - `checkout.session.async_payment_succeeded` → `paid`.
  - `checkout.session.async_payment_failed` → `failed`.
  Dedupe: insert the event id into `ProcessedEvent` (unique); a duplicate insert means
  return 200 and do nothing. Emails are sent when an order first becomes `paid` (buyer
  + sales), and a "payment failed" note goes to sales on failure. For `pending`, sales
  gets a "awaiting bank payment" note; the buyer gets Stripe's own receipt later.

### Orders and admin

- Prisma + Postgres (`DATABASE_URL`). Models:
  - `Order`: `id`, `stripeSessionId` (unique), `email`, `customerName`, `phone`,
    `items` (JSON: sku, name, quantity, unit price), `subtotal`, `tax`, `shipping`,
    `total` (cents), `currency`, `shippingAddress` (JSON), `hasFreight` (bool),
    `status` (`pending | paid | failed`), `createdAt`, `updatedAt`.
  - `ProcessedEvent`: `id` (Stripe event id), `createdAt`.
- `/admin/orders`: HTTP Basic Auth checked in middleware (proxy) against
  `ADMIN_USER` / `ADMIN_PASSWORD`; if either is unset the page returns 404. Table of
  orders, newest first, with a "freight to bill" marker on paid freight orders. Read
  only.

### Email

Resend (`RESEND_API_KEY`, `ORDER_FROM_EMAIL`, `SALES_EMAIL`). Plain, text-first HTML
emails. If `RESEND_API_KEY` is unset, log and skip rather than fail the webhook.

### Stripe sync script — `scripts/sync-stripe-products.ts`

For every purchasable SKU: find or create a Stripe Product (lookup by
`metadata.sku`), find an active Price with the same amount, else create one and
archive the old active Price. Writes `lib/stripe-prices.json` (`{ sku: { priceId,
amount } }`) instead of rewriting `lib/products.ts`. Run with `npm run stripe:sync`.
Refuses to run against a live key unless `--live` is passed.

### Legal pages

`/legal/terms-of-sale`, `/legal/shipping`, `/legal/returns` — short placeholder text,
each with a visible "TODO: review before launch" banner. Linked in `Footer.tsx`. The
Stripe terms-of-service consent requires the Terms URL to be set in the Stripe
dashboard (go-live checklist).

### Env and docs

`.env.example` gains: `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`,
`STRIPE_WEBHOOK_SECRET`, `DATABASE_URL`, `SALES_EMAIL`, `RESEND_API_KEY`,
`ORDER_FROM_EMAIL`, `ADMIN_USER`, `ADMIN_PASSWORD`, `PARCEL_SHIPPING_CENTS`,
`NEXT_PUBLIC_SITE_URL`. README gets a "Store" section: local testing with
`stripe listen --forward-to localhost:3001/api/webhooks/stripe` (port 3000 on a default
setup), test cards, and the go-live checklist (live keys, webhook endpoint, Stripe Tax
registrations, ACH enabled, terms URL, real legal text, real parcel rate).

If `STRIPE_SECRET_KEY` is unset, the site still builds and runs; `/api/checkout`
returns 503 and the cart's Checkout button shows "Online checkout is not available yet
— request a quote".

## Testing

- Unit tests (Vitest, new dev dependency) for: `getPurchasable` (quote-only and
  unknown SKUs rejected, cents conversion), cart reducer, checkout request validation
  and line-item building with Stripe mocked, webhook dedupe and status transitions
  with Stripe and Prisma mocked.
- `npm run build` and lint pass. Note: `next lint` was removed in Next 16; the lint
  script moves to `eslint .` with `eslint-config-next` (builder's call).
- Manual, in the browser: add an incubator model to the cart, change quantity, reload
  (cart persists), quote-only product has no Add to Cart.
- End-to-end in Stripe test mode (needs the owner's test keys, database, Stripe CLI):
  buy an incubator model with a test card → order `paid` in the DB, both emails, the
  success page total matches Stripe including tax. The spec's "buy a consumable" test
  runs once the owner supplies a consumable price.

## Owner must supply (cannot be done by the builder)

- Stripe account; test keys placed in `.env.local` by the owner; Stripe Tax and ACH
  turned on; later live keys and the production webhook endpoint.
- A Postgres database URL (e.g. Neon) and a Resend account with a verified sender.
- Stripe CLI installed locally for the end-to-end test.
- Prices for any non-incubator products that should be buyable; the parcel rate;
  real legal text.

## Left to the builder

File layout under `app/`, `components/`, `lib/`; drawer animation details within the
existing framer-motion style; email wording; admin table styling; exact test file
layout.
