# BT Engine Lab — Website

Marketing and product catalog website for **BT Engine Lab LLC**, a life science and proteomics equipment supplier based in Woodland Hills, CA.

## Tech Stack

- **Next.js 16** (App Router) + TypeScript
- **Stripe Checkout** (hosted) for online orders, **Prisma + Postgres** for order records, **Resend** for order emails
- **Tailwind CSS** with custom brand tokens
- **Framer Motion** for animations
- **Zod** for form validation
- **@21st-sdk** packages included for future AI assistant integration

## Setup

```bash
cd bt-engine-lab
npm install
cp .env.example .env.local
# Fill in .env.local values (optional — site works without them)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

See [`.env.example`](.env.example) for all supported variables.

| Variable | Purpose |
|----------|---------|
| `QUOTE_WEBHOOK_URL` | Webhook to receive quote form submissions (Zapier, Make, n8n, etc.) |
| `CONTACT_WEBHOOK_URL` | Webhook to receive contact form submissions |
| `NEXT_PUBLIC_SITE_URL` | Full site URL for SEO/OG (default: `https://www.btenginelab.com`) |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Google Analytics 4 ID |

## Deploying to Vercel

1. Push to a GitHub/GitLab repo
2. Import the project in [Vercel](https://vercel.com)
3. Set the root directory to `bt-engine-lab`
4. Add environment variables in the Vercel dashboard
5. Deploy

## Site Map

| Route | Description |
|-------|-------------|
| `/` | Homepage |
| `/products` | Product catalog with filters |
| `/products/[slug]` | Product detail |
| `/solutions` | Application hub |
| `/solutions/proteomics` | Proteomics workflow (priority page) |
| `/solutions/genomics` | Genomics |
| `/solutions/cell-biology` | Cell Biology |
| `/solutions/biochemistry` | Biochemistry |
| `/services` | Service offerings |
| `/about` | Company & founder |
| `/resources` | Blog/articles |
| `/resources/[slug]` | Article detail |
| `/contact` | Contact form + info |
| `/request-quote` | Dedicated quote request form |

## Store

Products with a price can be bought online through Stripe's hosted checkout. Products without a price stay quote-only, and every product page keeps its "Request a Quote" button.

| Route | Description |
|-------|-------------|
| `/checkout/success`, `/checkout/cancel` | Where Stripe sends the buyer back |
| `/api/checkout` | Creates the Stripe Checkout session |
| `/api/webhooks/stripe` | Receives Stripe events and records orders |
| `/admin/orders` | Order list (password protected) |
| `/legal/terms-of-sale`, `/legal/shipping`, `/legal/returns` | Store policies (placeholder text) |

### How it works

- The cart lives in the browser and holds only SKUs and quantities. The server looks up every price in `lib/products.ts` when creating the checkout session, so a price sent by the browser is never used. Quote-only and unknown SKUs are rejected.
- Stripe collects the address, calculates sales tax (Stripe Tax), and takes payment by card or US bank transfer (ACH).
- **Freight is not charged at checkout.** Orders with freight items show a $0 "freight quoted separately" line. After the order, get a carrier quote and send the buyer a Stripe invoice for it (the customer is saved in Stripe for this). If the buyer declines the freight quote, refund the order in full before shipping.
- Parcel items ship at one flat rate (`PARCEL_SHIPPING_CENTS`, default $45.00).
- Tax-exempt buyers are sent to the quote form; checkout does not handle exemption certificates.
- ACH payments take a few business days. The order is recorded as "awaiting bank payment" and becomes "paid" (with the confirmation email) when the money clears.

### Setup

1. **Stripe account** — in the Stripe dashboard, in **test mode**:
   - Turn on **Stripe Tax** and add your tax registrations (the states where you collect sales tax) and origin address.
   - Turn on **ACH Direct Debit** under Payment methods.
   - Set your **Terms of Service URL** under Settings → Public details (checkout requires buyers to accept it). Point it at `/legal/terms-of-sale`.
   - Create promotion codes under Products → Coupons if you want them.
2. **Keys** — put the test secret key in `.env.local` as `STRIPE_SECRET_KEY`. Fill in the other variables from `.env.example`.
3. **Database** — set `DATABASE_URL` to a Postgres database (Neon, Supabase, Vercel Postgres…), then:
   ```bash
   npm run db:push
   ```
   This reads `DATABASE_URL` from `.env.local`. Run it once for every database you use, including the production one (with the production URL in `.env.local` for that run), and again after pulling a change to `prisma/schema.prisma`.
4. **Products in Stripe** — create Stripe products and prices from the catalog:
   ```bash
   npm run stripe:sync -- --dry-run   # shows what would change
   npm run stripe:sync                # creates them; writes lib/stripe-prices.json
   ```
   Commit `lib/stripe-prices.json`. Run the sync again whenever a price in `lib/products.ts` changes. If it has not been run, checkout still works using catalog prices directly.
5. **Webhook, local** — with the [Stripe CLI](https://docs.stripe.com/stripe-cli):
   ```bash
   stripe listen --all-snapshot --forward-to localhost:3000/api/webhooks/stripe
   ```
   Use the port your dev server prints. It is 3000 by default; if this site runs on another port (for example 3001 because something else has 3000), change it here, or the events go to the wrong site.
   Put the `whsec_…` value it prints in `.env.local` as `STRIPE_WEBHOOK_SECRET` and restart `npm run dev`.
6. **Webhook, production** — in Stripe → Developers → Webhooks, add `https://<your-domain>/api/webhooks/stripe` with these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`. Copy its signing secret into the host's `STRIPE_WEBHOOK_SECRET`.
7. **Emails** — verify your sending domain in Resend, then set `RESEND_API_KEY`, `ORDER_FROM_EMAIL` and `SALES_EMAIL`.
8. **Admin** — set `ADMIN_USER` and `ADMIN_PASSWORD` to open `/admin/orders`. With either one empty the page answers 404.

Test a purchase with card `4242 4242 4242 4242`, any future date and any CVC.

### Going live

Repeat steps 1, 2, 4 and 6 in Stripe's live mode with live keys (`npm run stripe:sync -- --live`). Before that: replace the placeholder policy text under `app/legal/`, and have your accountant confirm the product tax code in `lib/tax.ts`.

### Product fields

Each product in `lib/products.ts` can set `price` (**in cents**: `price: 4900` is $49.00; omit for quote-only), `purchaseMode` (`"buy"`, `"quote"` or `"both"`), `goodsType`, `shippingClass` (`"parcel"` or `"freight"`), `inStock` and `leadTimeDays`. Sensible defaults are filled in from the category when they are left out.

### Checks

```bash
npm test        # unit tests
npm run lint
npm run build
```

## LW Scientific catalog

120 LW Scientific products live in `lib/products-lw-scientific.ts` (source data and import notes in `data/lw-scientific/`). Photos are in `public/images/products/lw-scientific/`.

- They are **quote-only**. The cart and the checkout server refuse them.
- `referencePriceUsd` is another retailer's public price, kept for reference. It is not our price. Set `SHOW_LW_REFERENCE_PRICES = true` in that file to show it on the site as "From $X (reference price)".
- To sell one online, give it a real `price` in cents and `purchaseMode: "both"` (or `"buy"`), then run `npm run stripe:sync`.
- Before going live, confirm with LW Scientific that their photos and model names may be used.

## Adding Products

Edit `lib/products.ts` — add entries to the `catalog` array. Images use Unsplash URLs by default; replace with real product imagery hosted via Next.js Image (add domains to `next.config.ts`).

## Brand Tokens

Defined in `tailwind.config.ts`:

- **Navy** `#0B1F3A` — primary dark
- **Cobalt** `#1E40AF` — secondary
- **Cyan** `#06B6D4` — accent / CTAs
- **Light** `#F8FAFC` — section backgrounds
- **Dark** `#0F172A` — body text
