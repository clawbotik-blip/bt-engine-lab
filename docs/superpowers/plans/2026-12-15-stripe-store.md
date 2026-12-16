# Stripe Store Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let buyers pay for priced products on btenginelab.com through hosted Stripe Checkout, while quote requests keep working.

**Architecture:** The catalog stays in `lib/products.ts`; one server-safe lookup (`getPurchasable`) is the single source of what can be bought and at what price. A client cart holds only `{sku, quantity}`; `/api/checkout` re-prices on the server and creates a hosted Checkout Session; a signed webhook writes orders to Postgres (Prisma) and sends email (Resend).

**Tech Stack:** Next.js 16.2 App Router, React 18, TypeScript, Tailwind 3, framer-motion, zod, `stripe` (Node SDK), Prisma + Postgres, Resend, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-stripe-store-design.md` — read it first; this plan does not repeat its reasoning.

## Global Constraints

- Branch `feature/stripe-store`. Never push, never touch `main`. Commit each task locally.
- All money is integer cents. Currency `"usd"`.
- The browser never sends a price; the server never reads one from the request.
- Quote-only, unpriced, or `inStock: false` items are never purchasable, in UI or API.
- No invented prices. Only the incubator `models` have prices.
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `DATABASE_URL`, `RESEND_API_KEY`, `ADMIN_PASSWORD` are read only in server files (`app/api/**`, `lib/server/**`, `scripts/**`, `proxy.ts`). Every file under `lib/server/` starts with `import "server-only";`.
- The site must build and run with none of the new env vars set.
- Do not write any key or secret into any file. `.env.local` is the owner's to fill in.
- Existing quote flow (`/request-quote`, `/api/quote`, per-row Quote links) is unchanged.
- Keep existing design tokens/classes (`btn-primary`, `btn-outline`, `brand-navy`, `cyan-500`, `container-wide`, `eyebrow`). No new decorative elements.
- Exact copy (use verbatim):
  - Freight notice: `Freight is quoted and billed separately after your order. If you don't accept the freight quote, you can cancel for a full refund any time before your order ships.`
  - Shipping option name: `Freight — quoted and billed separately`
  - Tax-exempt line: `Tax-exempt or buying for resale? Request a quote.` (links to `/request-quote`)
  - Tax line: `Sales tax calculated at checkout`
  - No-Stripe message: `Online checkout is not available yet — request a quote`
  - Out of stock: `Out of stock online`
- Before using a Stripe, Prisma, Resend or Next 16 API, check the installed version's docs/types; do not rely on memory for option names. In Next 16 the middleware file is `proxy.ts` (verify in `node_modules/next` docs/types; fall back to `middleware.ts` only if `proxy.ts` is not supported).
- Local dev port is 3001.

## Review Focus

1. **Tampered cart request** (quote-only SKU, unknown SKU, quantity 0 / −1 / 1.5 / 1000, extra `price` field): API returns 400 and creates no session. → Task 4 tests.
2. **Stale cart in localStorage** (SKU removed or turned quote-only, corrupt JSON, quantity out of range): cart loads without crashing and drops/clamps bad lines. → Task 2 tests.
3. **Webhook delivered twice or out of order** (`async_payment_succeeded` before `completed`, duplicate event id): one order row, emails sent once, status never goes from `paid` back to `pending`. → Task 5 tests.
4. **Stale Stripe price id** (`lib/stripe-prices.json` amount differs from catalog price after a price change): checkout uses `price_data` with the catalog price, not the stale id. → Task 4 tests.
5. **Missing configuration** (no Stripe key, no DB, no Resend key, no admin password): checkout returns 503 with the no-Stripe message; webhook returns 503; email is skipped without failing the webhook; `/admin/orders` is 404. → Tasks 4, 5, 6 tests.

---

## File Map

| File | Responsibility |
| --- | --- |
| `lib/products.ts` (modify) | New fields, variant derivation |
| `lib/purchasable.ts` (create) | `getPurchasable`, `listPurchasable`, `formatCents`, `displayPrice` — pure, used by client and server |
| `lib/cart.ts` (create) | Pure cart reducer + storage parse/serialize |
| `components/cart/CartProvider.tsx`, `CartDrawer.tsx`, `CartButton.tsx`, `AddToCartButton.tsx` (create) | Cart UI |
| `lib/server/stripe.ts` (create) | Stripe client factory (returns `null` when unconfigured) |
| `lib/server/checkout.ts` (create) | Build Checkout Session params from a validated cart |
| `lib/stripe-prices.json` (create, `{}`) | SKU → `{priceId, amount}` written by sync script |
| `app/api/checkout/route.ts` (create) | POST endpoint |
| `prisma/schema.prisma`, `lib/server/db.ts` (create) | Orders storage |
| `lib/server/orders.ts`, `lib/server/email.ts` (create) | Webhook event handling, emails |
| `app/api/webhooks/stripe/route.ts` (create) | Signed webhook |
| `app/checkout/success/page.tsx`, `app/checkout/cancel/page.tsx` (create) | Post-checkout pages |
| `proxy.ts`, `lib/server/admin-auth.ts`, `app/admin/orders/page.tsx` (create) | Admin |
| `scripts/sync-stripe-products.ts` (create) | Stripe product/price sync |
| `app/legal/{terms-of-sale,shipping,returns}/page.tsx` (create) | Placeholder legal pages |
| `components/Navbar.tsx`, `Footer.tsx`, `ProductCard.tsx`, `FilterSidebar.tsx`, `app/layout.tsx`, `app/products/page.tsx`, `app/products/[slug]/page.tsx` (modify) | Storefront wiring |
| `tests/**` (create), `vitest.config.ts`, `eslint.config.mjs`, `package.json`, `.env.example`, `README.md`, `.gitignore` | Tooling and docs |

---

### Task 1: Tooling, product model, purchasable lookup

**Files:**
- Modify: `package.json`, `.gitignore`, `lib/products.ts`
- Create: `vitest.config.ts`, `eslint.config.mjs`, `lib/purchasable.ts`, `tests/purchasable.test.ts`

**Interfaces — Produces:**
```ts
// lib/products.ts
export type PurchaseMode = "buy" | "quote" | "both";
export type GoodsType = "equipment" | "consumables";
export type ShippingClass = "parcel" | "freight";
export interface ProductVariant { sku: string; label: string; price: number } // cents
// Product gains: purchaseMode, goodsType, shippingClass, inStock: boolean,
//   leadTimeDays?: number, currency: "usd", price?: number, variants?: ProductVariant[]
export function variantsFromModels(models: IncubatorModel[]): ProductVariant[];

// lib/purchasable.ts
export interface Purchasable {
  productId: string; productSlug: string; sku: string; name: string;
  price: number; currency: "usd"; shippingClass: ShippingClass;
}
export function getPurchasable(sku: string): Purchasable | undefined;
export function listPurchasable(): Purchasable[];
export function isBuyable(product: Product): boolean;            // has ≥1 purchasable SKU
export function formatCents(cents: number): string;              // 418800 -> "$4,188.00"
export function displayPrice(product: Product): string;          // "$x" | "From $4,188.00" | "Quote only"
```

- [ ] **Step 1: Tooling.** Add dev deps `vitest`, `eslint`, `eslint-config-next`. Scripts: `"test": "vitest run"`, `"lint": "eslint ."`. `vitest.config.ts`: node environment, `@` alias → repo root, include `tests/**/*.test.ts`, and alias `server-only` to an empty stub so server modules can be imported in tests. `eslint.config.mjs`: flat config with `eslint-config-next` core-web-vitals + typescript, ignoring `.next`, `node_modules`, `next-env.d.ts`. Add `tsconfig.tsbuildinfo` to `.gitignore`. Run `npm run lint` — fix or, for pre-existing issues in untouched files only, note them in the commit message; do not refactor unrelated code.
- [ ] **Step 2: Write failing tests** in `tests/purchasable.test.ts`:
```ts
expect(getPurchasable("SCO2W")).toMatchObject({ productId: "inc-001", price: 418800, currency: "usd", shippingClass: "freight" });
expect(getPurchasable("SCO2W-2")?.price).toBe(460800);
expect(getPurchasable("SCO58-2")?.price).toBe(1797600);
expect(getPurchasable("SCO2W")?.name).toBe("SCO Series — CO₂ Incubators — SCO2W (Water Jacket, 1.8 cu.ft, 115V)");
expect(getPurchasable("BP-TPEX-100")).toBeUndefined();   // unpriced product stays quote-only
expect(getPurchasable("nope")).toBeUndefined();
expect(getPurchasable("")).toBeUndefined();
expect(listPurchasable().every(p => Number.isInteger(p.price) && p.price > 0)).toBe(true);
expect(new Set(listPurchasable().map(p => p.sku)).size).toBe(listPurchasable().length); // unique SKUs
expect(formatCents(418800)).toBe("$4,188.00");
expect(displayPrice(productBySlug("sco-co2-incubators"))).toBe("From $4,188.00");
expect(displayPrice(productBySlug("protein-extraction-kit-total"))).toBe("Quote only");
expect(listPurchasable()).toHaveLength(52);   // 26 incubator models × 2 voltages
// inStock:false and purchaseMode:"quote" make a priced product non-purchasable
// (test isBuyable / an internal resolver with a hand-built Product object)
```
- [ ] **Step 3: Run** `npm test` — expect FAIL (module not found).
- [ ] **Step 4: Implement.** In `lib/products.ts` add the types/fields; `variantsFromModels` yields two variants per model: `{ sku: m.sku_115v, label: "<sku> (<type>, <capacity> cu.ft, 115V)", price: m.price_115v_usd * 100 }` and the 230V twin. Incubators (`inc-001`…`inc-004`): `purchaseMode: "both"`, `goodsType: "equipment"`, `shippingClass: "freight"`, `inStock: true`, `variants: variantsFromModels(models)` (compute after the array literal or via a small `incubator()` builder so `models` is typed once). The other 8: `purchaseMode: "quote"`, `inStock: true`; `goodsType`/`shippingClass` = `"consumables"`/`"parcel"` when `categorySlug` is `consumables-reagents`, `sample-prep` or `mass-spectrometry`, else `"equipment"`/`"freight"`. `lib/purchasable.ts` builds a `Map<sku, Purchasable>` once at module load; purchasable name is `"<product.name> — <variant.label>"` (or just `product.name` for single-price products).
- [ ] **Step 5: Run** `npm test` (PASS), `npx tsc --noEmit` (clean), `npm run build` (succeeds).
- [ ] **Step 6: Commit** `feat(store): product purchase fields and purchasable lookup`.

### Task 2: Cart state

**Files:** Create `lib/cart.ts`, `tests/cart.test.ts`

**Interfaces — Consumes:** `getPurchasable`. **Produces:**
```ts
export interface CartLine { sku: string; quantity: number }
export const CART_STORAGE_KEY = "btel-cart-v1";
export const MAX_QTY = 99;
export type CartAction =
  | { type: "add"; sku: string; quantity?: number }
  | { type: "setQuantity"; sku: string; quantity: number }
  | { type: "remove"; sku: string } | { type: "clear" }
  | { type: "replace"; lines: CartLine[] };
export function cartReducer(state: CartLine[], action: CartAction): CartLine[];
export function parseStoredCart(raw: string | null): CartLine[];   // never throws
export function cartSubtotal(lines: CartLine[]): number;            // cents
export function cartCount(lines: CartLine[]): number;               // sum of quantities
export function cartHasFreight(lines: CartLine[]): boolean;
```

- [ ] **Step 1: Failing tests:** add merges quantity for an existing SKU; add of a non-purchasable SKU is a no-op; quantity clamps to 1…99 (`setQuantity` 0 removes the line; 150 → 99; 2.7 → 2); `parseStoredCart` returns `[]` for `null`, `"not json"`, `"{}"`, `'[{"sku":1}]'`, and drops `{sku:"BP-TPEX-100",quantity:1}` while keeping `{sku:"SCO2W",quantity:2}`; `cartSubtotal([{sku:"SCO2W",quantity:2}])` is `837600`; `cartHasFreight` true for incubators, false for `[]`.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement** as pure functions (no `window` access). **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(store): cart reducer and storage parsing`.

### Task 3: Cart UI and storefront

**Files:**
- Create: `components/cart/CartProvider.tsx`, `CartDrawer.tsx`, `CartButton.tsx`, `AddToCartButton.tsx`
- Modify: `app/layout.tsx`, `components/Navbar.tsx`, `components/ProductCard.tsx`, `components/FilterSidebar.tsx`, `app/products/page.tsx`, `app/products/[slug]/page.tsx`

**Interfaces — Consumes:** Tasks 1–2. **Produces:**
```ts
// CartProvider.tsx ("use client")
export function useCart(): {
  lines: CartLine[]; count: number; subtotal: number; hasFreight: boolean;
  isOpen: boolean; open(): void; close(): void;
  add(sku: string, quantity?: number): void; setQuantity(sku: string, q: number): void;
  remove(sku: string): void; clear(): void;
  checkout(): Promise<void>;   // POST /api/checkout, then window.location = url; sets `error`
  error: string | null; pending: boolean;
};
// AddToCartButton.tsx: props { sku: string; label?: string; buyNow?: boolean; className?: string }
```

- [ ] **Step 1: Provider.** Hydrate from `localStorage` in an effect after mount (avoid hydration mismatch), persist on change, wrap `<Navbar/><main/><Footer/>` in `app/layout.tsx`, render `<CartDrawer/>` once inside it.
- [ ] **Step 2: Drawer.** Right-side panel, `role="dialog"` `aria-modal`, closes on Escape and backdrop click, focus moves in on open and back on close, framer-motion slide matching the mobile-menu animation already in `Navbar.tsx`, honour `prefers-reduced-motion`. Each line: name, SKU, unit price, − / quantity / + , Remove, line total. Footer: Subtotal, the Tax line, the Freight notice when `hasFreight`, the Tax-exempt line, a `btn-primary` "Checkout" button (disabled while `pending`), and `error` text when set. Empty state: "Your cart is empty" + link to `/products`.
- [ ] **Step 3: Navbar.** `CartButton` (bag icon + count badge, `aria-label="Cart, N items"`) left of the existing "Request a Quote" button on desktop and in the mobile header bar.
- [ ] **Step 4: Product page.** In the Models & Pricing table replace the single "Quote" column with two: "Buy" (two compact `AddToCartButton`s labelled `115V` and `230V`, rendered only when `getPurchasable(sku)` exists) and the existing "Quote" link unchanged. For a product with a top-level `price` and `purchaseMode !== "quote"`, add `AddToCartButton` ("Add to Cart") and one with `buyNow` ("Buy Now") before the existing "Request a Quote" link. When a product is priced but `inStock` is false show the Out of stock text instead of buy buttons. Show the Tax-exempt line under the buttons on buyable products. The page is a server component — only the buttons are client components.
- [ ] **Step 5: Listing.** `ProductCard` shows `displayPrice(product)` above the "View details" row. `FilterSidebar` gains a checkbox "Available to buy online" toggling `?buyable=1` (preserve other params, same `navigate` helper). `app/products/page.tsx` reads `buyable` and filters with `isBuyable`.
- [ ] **Step 6: Verify in the browser** (dev server on 3001): on `/products/sco-co2-incubators` add `SCO2W` 115V → drawer opens with $4,188.00; + makes subtotal $8,376.00; reload keeps the cart; `/products?buyable=1` lists exactly the 4 incubator series; a quote-only product page has no Add to Cart; no console errors; drawer usable at 375px width. `npm run build`, `npm run lint`, `npm test` pass.
- [ ] **Step 7: Commit** `feat(store): cart drawer and buy buttons`.

### Task 4: Checkout API

**Files:**
- Create: `lib/server/stripe.ts`, `lib/server/checkout.ts`, `lib/stripe-prices.json` (`{}`), `app/api/checkout/route.ts`, `tests/checkout.test.ts`
- Modify: `package.json` (add `stripe`, `server-only`)

**Interfaces — Produces:**
```ts
// lib/server/stripe.ts
export function getStripe(): Stripe | null;       // null when STRIPE_SECRET_KEY unset; memoized
export const PRODUCT_TAX_CODE = "txcd_99999999";
// lib/server/checkout.ts
export const checkoutRequestSchema: z.ZodType<{ items: { sku: string; quantity: number }[] }>;
  // strict object; items 1..50; quantity integer 1..99; unknown keys rejected
export type CartCheck =
  | { ok: true; lines: { item: Purchasable; quantity: number }[] }
  | { ok: false; invalidSkus: string[] };
export function checkCart(items: { sku: string; quantity: number }[]): CartCheck; // merges duplicate SKUs
export function buildSessionParams(
  lines: { item: Purchasable; quantity: number }[],
  opts: { siteUrl: string; priceMap: Record<string, { priceId: string; amount: number }>; parcelShippingCents: number }
): Stripe.Checkout.SessionCreateParams;
```

- [ ] **Step 1: Failing tests** (`buildSessionParams` and `checkCart` are pure — no Stripe mock needed for them):
  - schema rejects `{items:[]}`, quantity `0`, `-1`, `1.5`, `100`, an extra `price` key on an item, 51 items.
  - `checkCart([{sku:"BP-TPEX-100",quantity:1},{sku:"SCO2W",quantity:1}])` → `{ok:false, invalidSkus:["BP-TPEX-100"]}`.
  - `checkCart` merges `SCO2W` ×1 and ×2 into one line ×3; merged quantity above 99 is invalid.
  - For `SCO2W`×2 with empty `priceMap`: `line_items[0]` is `{ quantity: 2, price_data: { currency:"usd", unit_amount: 418800, tax_behavior:"exclusive", product_data:{ name: <purchasable name>, tax_code:"txcd_99999999", metadata:{ sku:"SCO2W" } } } }`.
  - With `priceMap = { SCO2W: { priceId:"price_x", amount: 418800 } }` → `line_items[0]` is `{ price:"price_x", quantity:2 }`; with `amount: 400000` (stale) → falls back to `price_data` at `418800`.
  - Params include: `mode:"payment"`, `customer_creation:"always"`, `automatic_tax:{enabled:true}`, `shipping_address_collection:{allowed_countries:["US"]}`, `billing_address_collection:"required"`, `phone_number_collection:{enabled:true}`, `tax_id_collection:{enabled:true}`, `allow_promotion_codes:true`, `payment_method_types:["card","us_bank_account"]`, `consent_collection:{terms_of_service:"required"}`, `success_url: siteUrl + "/checkout/success?session_id={CHECKOUT_SESSION_ID}"`, `cancel_url: siteUrl + "/checkout/cancel"`, `metadata.cart === "SCO2W:2"`, `metadata.hasFreight === "true"`.
  - Freight cart → exactly one `shipping_options` entry: fixed amount `0` usd, display name = the Shipping option name; and `custom_text.submit.message` = the Freight notice. (A parcel-only cart → one option, amount `parcelShippingCents`, display name `Standard shipping` — test with a hand-built `Purchasable` of class `parcel`.)
  - `metadata.cart` never exceeds 500 chars (50 lines of long SKUs → truncated).
  - Route: with `getStripe` mocked to `null` → 503 `{ error: <No-Stripe message> }`; invalid body → 400; quote-only SKU → 400 `{ error, invalidSkus }` and `sessions.create` not called; valid → 200 `{ url }` and `sessions.create` called once with `buildSessionParams` output.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** Route: `export const runtime = "nodejs"`; validate the body and the cart **before** checking whether Stripe is configured, so tampering is rejected with 400 regardless of configuration; `siteUrl` from `NEXT_PUBLIC_SITE_URL`, else the request origin; `parcelShippingCents` from `PARCEL_SHIPPING_CENTS` (integer ≥ 0) else `1500`; Stripe errors → 502 with a generic message, details logged server-side only. Check Stripe's current typings for `us_bank_account` + `automatic_tax` + `tax_id_collection` compatibility with `customer_creation`; if the SDK types reject a combination, follow the types and record the deviation in the commit message.
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit`, `npm run build` — PASS. Confirm no secret reaches the client: `grep -r "STRIPE_SECRET_KEY\|sk_" .next/static` returns nothing.
- [ ] **Step 5: Browser check without keys:** clicking Checkout shows the No-Stripe message in the drawer.
- [ ] **Step 6: Commit** `feat(store): server-validated Stripe Checkout session`.

### Task 5: Orders, webhook, email

**Files:**
- Create: `prisma/schema.prisma`, `lib/server/db.ts`, `lib/server/orders.ts`, `lib/server/email.ts`, `app/api/webhooks/stripe/route.ts`, `tests/orders.test.ts`
- Modify: `package.json` (add `prisma`, `@prisma/client`, `resend`; scripts `"postinstall": "prisma generate"`, `"db:push": "prisma db push"`)

**Interfaces — Produces:**
```prisma
model Order {
  id               String   @id @default(cuid())
  stripeSessionId  String   @unique
  stripeCustomerId String?
  email            String
  customerName     String?
  phone            String?
  items            Json     // [{ sku, name, quantity, unitAmount }]
  subtotal         Int      // cents
  tax              Int
  shipping         Int
  total            Int
  currency         String   @default("usd")
  shippingAddress  Json?
  hasFreight       Boolean  @default(false)
  status           String   // "pending" | "paid" | "failed"
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
}
model ProcessedEvent {
  id        String   @id
  createdAt DateTime @default(now())
}
```
```ts
// lib/server/db.ts
export function getDb(): PrismaClient | null;      // null when DATABASE_URL unset; singleton across HMR
// lib/server/orders.ts
export type OrderStatus = "pending" | "paid" | "failed";
export interface OrderStore {                      // thin seam so tests need no database
  markEventProcessed(eventId: string): Promise<boolean>;   // false if already processed
  unmarkEvent(eventId: string): Promise<void>;             // used when handling fails
  upsertOrder(data: OrderInput): Promise<{ order: OrderRecord; previousStatus: OrderStatus | null }>;
}
export function nextStatus(current: OrderStatus | null, incoming: OrderStatus): OrderStatus; // paid is terminal
export function handleStripeEvent(event: Stripe.Event, deps: {
  store: OrderStore; stripe: Stripe; mailer: Mailer;
}): Promise<{ handled: boolean }>;
export function prismaOrderStore(db: PrismaClient): OrderStore;
// lib/server/email.ts
export interface Mailer {
  orderPaid(order: OrderRecord): Promise<void>;          // buyer + sales
  orderPending(order: OrderRecord): Promise<void>;       // sales only: "awaiting bank payment"
  orderFailed(order: OrderRecord): Promise<void>;        // sales only
}
export function getMailer(): Mailer;   // logs and skips when RESEND_API_KEY unset; never throws
```

- [ ] **Step 1: Failing tests** with an in-memory `OrderStore` and spy `Mailer`:
  - `checkout.session.completed` with `payment_status:"paid"` → order `paid`, `orderPaid` called once.
  - same event id delivered again → no second upsert, `orderPaid` still called once.
  - `completed` with `payment_status:"unpaid"` → `pending`, `orderPending` once; then `async_payment_succeeded` → `paid`, `orderPaid` once.
  - `async_payment_succeeded` arriving **before** `completed` → order `paid`; the later `completed`(unpaid) leaves it `paid` and sends nothing more.
  - `async_payment_failed` → `failed`, `orderFailed` once; a `failed` order can still become `paid` later.
  - unrelated event type → `{handled:false}`, nothing written.
  - amounts map from the session: `subtotal = amount_subtotal`, `tax = total_details.amount_tax`, `shipping = total_details.amount_shipping`, `total = amount_total`; `hasFreight` from `metadata.hasFreight === "true"`; items come from `stripe.checkout.sessions.listLineItems` (mocked) with SKU from the price/product metadata, falling back to parsing `metadata.cart`.
  - a `Mailer` method that throws does not make `handleStripeEvent` throw.
  - a store error during upsert → the event is unmarked and the error propagates.
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement.** Check the installed Prisma major version's setup requirements (config file, client output path, driver adapter) and follow them; the build must still succeed with `DATABASE_URL` unset (`prisma generate` needs no database). Webhook route: `runtime = "nodejs"`, read `await request.text()`, verify with `stripe.webhooks.constructEvent` and `STRIPE_WEBHOOK_SECRET`; missing Stripe/secret/DB → 503; bad signature → 400; handler error → 500 (so Stripe retries). Emails: plain HTML + text, include items, totals, order id; `orderPaid` to the buyer includes the Freight notice when `hasFreight`; sales copy to `SALES_EMAIL`, from `ORDER_FROM_EMAIL`.
- [ ] **Step 4: Run** `npm test`, `npx tsc --noEmit`, `npm run build` — PASS.
- [ ] **Step 5: Commit** `feat(store): order storage, Stripe webhook and order emails`.

### Task 6: Success, cancel and admin pages

**Files:**
- Create: `app/checkout/success/page.tsx`, `app/checkout/success/ClearCart.tsx`, `app/checkout/cancel/page.tsx`, `lib/server/admin-auth.ts`, `proxy.ts`, `app/admin/orders/page.tsx`, `tests/admin-auth.test.ts`
- Modify: `app/robots.ts`

**Interfaces — Produces:**
```ts
// lib/server/admin-auth.ts
export function checkBasicAuth(header: string | null, user?: string, password?: string):
  "ok" | "unauthorized" | "disabled";   // "disabled" when user or password is unset/empty
```

- [ ] **Step 1: Failing tests** for `checkBasicAuth`: unset creds → `"disabled"`; no header, malformed header, wrong password, right user with password prefix → `"unauthorized"`; correct → `"ok"`; comparison is constant-time (`crypto.timingSafeEqual` on equal-length digests).
- [ ] **Step 2: Implement.** `proxy.ts` matches `/admin/:path*`: `"disabled"` → 404, `"unauthorized"` → 401 with `WWW-Authenticate: Basic realm="BT Engine Lab admin"`. `/admin/orders`: `dynamic = "force-dynamic"`, `robots: noindex`, newest 200 orders in a table (date, order id, email, items summary, total, status, a "Freight to bill" badge when `hasFreight && status === "paid"`); "Database not configured" when `getDb()` is null. Add `/admin` and `/checkout` to `disallow` in `app/robots.ts`.
- [ ] **Step 3: Success page.** Server component; `session_id` missing/invalid or Stripe unconfigured → a plain "We couldn't find that order" state with a link to `/contact` (no crash). Otherwise retrieve the session with line items and show items, subtotal, shipping, tax, total, email; "Payment processing — bank transfers take a few business days" when `payment_status !== "paid"`; the Freight notice when `metadata.hasFreight === "true"`. `ClearCart` (client) clears the cart once on mount. `noindex`.
- [ ] **Step 4: Cancel page.** "Checkout cancelled — your cart is saved." with a button that opens the cart drawer and a link to `/products`.
- [ ] **Step 5: Verify:** tests, tsc, build, lint pass. Browser: `/checkout/cancel` renders and opens the drawer; `/checkout/success` with no id shows the not-found state; `/admin/orders` returns 404 with no admin env set.
- [ ] **Step 6: Commit** `feat(store): checkout result pages and orders admin`.

### Task 7: Stripe sync script

**Files:** Create `scripts/sync-stripe-products.ts`, `tests/sync.test.ts`; modify `package.json` (dev dep `tsx`; script `"stripe:sync": "tsx scripts/sync-stripe-products.ts"`)

**Interfaces — Produces:**
```ts
export function planSync(
  catalog: Purchasable[],
  existing: { sku: string; productId: string; activePrices: { id: string; unit_amount: number }[] }[]
): { createProducts: Purchasable[]; createPrices: { sku: string; amount: number }[];
     archivePrices: string[]; keep: Record<string, { priceId: string; amount: number }> };
```

- [ ] **Step 1: Failing tests** for `planSync`: new SKU → create product + price; same amount → keep, nothing archived; changed amount → create new price and archive the old id; two active prices where one matches → keep the match, archive the other.
- [ ] **Step 2: Implement.** Script reads `STRIPE_SECRET_KEY` from the environment (load `.env.local` via Node's `--env-file-if-exists` or `process.loadEnvFile`), exits with a clear message when unset, **refuses a key starting `sk_live_` unless `--live` is passed**, supports `--dry-run` (print the plan, change nothing). Products are found by `metadata.sku`; new prices carry `tax_behavior: "exclusive"`, product `tax_code: PRODUCT_TAX_CODE`. Writes `lib/stripe-prices.json` sorted by SKU. Move `PRODUCT_TAX_CODE` to a file importable without `server-only` if the script cannot import `lib/server/stripe.ts`.
- [ ] **Step 3: Run** tests PASS; `npm run stripe:sync` with no key prints the message and exits non-zero.
- [ ] **Step 4: Commit** `feat(store): Stripe product and price sync script`.

### Task 8: Legal pages, env example, README

**Files:** Create `app/legal/terms-of-sale/page.tsx`, `app/legal/shipping/page.tsx`, `app/legal/returns/page.tsx`; modify `components/Footer.tsx`, `app/sitemap.ts`, `.env.example`, `README.md`

- [ ] **Step 1: Legal pages.** Each has an amber banner `TODO: placeholder text — review with counsel before launch` and short placeholder sections. Shipping and Returns both include the Freight notice verbatim; Shipping states US-only delivery; Terms states prices are in USD and exclude sales tax and freight. Add a "Store policies" group (three links) to the footer bottom row next to the existing Privacy/Terms links; add the three URLs to the sitemap.
- [ ] **Step 2: `.env.example`.** Append, with one-line comments and no values: `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `DATABASE_URL`, `SALES_EMAIL`, `RESEND_API_KEY`, `ORDER_FROM_EMAIL`, `ADMIN_USER`, `ADMIN_PASSWORD`, `PARCEL_SHIPPING_CENTS`, `NEXT_PUBLIC_SITE_URL`.
- [ ] **Step 3: README "Store" section:** how buying works (one paragraph); making a product buyable (add `price`, set `purchaseMode`); setup order (Stripe test keys → database + `npm run db:push` → Resend → `npm run stripe:sync`); local webhook testing `stripe listen --forward-to localhost:3001/api/webhooks/stripe` (port 3000 on a default setup); test card `4242 4242 4242 4242` and Stripe's test bank account flow; billing freight (find the customer in Stripe → create invoice); go-live checklist (live keys in Vercel, webhook endpoint for the three events, Stripe Tax registrations, ACH enabled, Terms of Service URL set in Stripe Checkout settings, accountant confirms `PRODUCT_TAX_CODE`, real parcel rate, legal text reviewed, `ADMIN_*` set). Fix "Next.js 14" → 16. Link the spec.
- [ ] **Step 4: Verify:** build, lint, tests pass; the three pages render and are linked from the footer.
- [ ] **Step 5: Commit** `docs(store): legal placeholders, env example and store README`.

### Task 9: Whole-flow verification

- [ ] **Step 1:** `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build` — all pass; `grep -rE "sk_(test|live)_|whsec_" .next/static app components lib scripts` finds nothing.
- [ ] **Step 2: Browser pass on 3001** (no keys): home, `/products`, `/products?buyable=1`, an incubator page, a quote-only page, `/request-quote` (still submits as before), cart add/quantity/remove/reload, checkout shows the No-Stripe message, legal pages, mobile width 375. No console errors.
- [ ] **Step 3: `curl` the API directly:** POST `/api/checkout` with a quote-only SKU and with `{"items":[{"sku":"SCO2W","quantity":1,"price":1}]}` — both return 400.
- [ ] **Step 4: Report** what could not be verified without the owner's Stripe test keys, database and Stripe CLI: the real test payment, tax total on the success page, webhook delivery, emails. List the owner's setup steps from the README.

## Not in this plan (owner actions)

Stripe account and keys in `.env.local`; Stripe Tax and ACH enabled; Postgres database; Resend account and verified sender; Stripe CLI; consumable prices; real parcel rate; legal text; merging to `main` and deploying.
