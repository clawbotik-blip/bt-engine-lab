# Merchant compliance audit

Audit of the site against the 16 requirements in `docs/MERCHANT-COMPLIANCE-PROMPT.md`, done on 2026-12-15 on branch `feature/labnet-catalog` at commit `a460e1a`. Nothing was changed for this audit. The fixes made afterwards on `fix/merchant-compliance` are listed under "Status after the fixes" at the end; the tables in between describe the site before them.

How it was checked: reading the source, a crawl of 189 pages on `localhost:3001` for broken internal links, and text searches for claims and placeholder wording.

Totals: 4 PASS, 9 FIX, 3 MISSING.

## Results

| # | Requirement | Status | File | What's wrong |
|---|---|---|---|---|
| 1 | Legal business name on the site | FIX | `components/Footer.tsx`, `components/LegalPage.tsx`, `app/legal/*` | "BT Engine Lab LLC" is in the footer copyright line and in Terms of Sale. The Shipping and Returns pages only say "BT Engine Lab". None of the legal pages state the seller's name and address at the top. Whether it matches the Stripe account is for the owner to confirm. |
| 2 | Contact details from every page | FIX | `components/Footer.tsx`, `app/contact/page.tsx` | Phone and address are in the footer and on the contact page. Business hours are on the contact page. **No email address is shown anywhere on the site.** The contact form posts to `/api/contact`, which forwards to a webhook set in the environment; I did not send a test message. |
| 3 | Real descriptions and a clear price or "quote" | PASS | `lib/products*.ts`, `components/ProductCard.tsx` | All 133 products have a description. 3 show a price ("From $…"), 130 show "Quote only". |
| 4 | Refund policy | MISSING | `app/legal/returns/page.tsx` | Says refunds go back to the original payment method. Does not say when a refund is given, how to ask, or how long it takes. |
| 5 | Return policy | MISSING | `app/legal/returns/page.tsx` | The section reads "Return terms … are to be added here before launch." No window, condition, RMA steps, return freight, restocking fee or non-returnable items. |
| 6 | Shipping policy | FIX | `app/legal/shipping/page.tsx` | Has US-only shipping and freight billed separately. Missing: carriers, actual lead times, that the freight bill comes as a Stripe invoice, and a damaged-shipment claim process (a short version sits on the Returns page). |
| 7 | Cancellation policy | PASS | `app/legal/returns/page.tsx` | "Cancelling before shipment" covers it: full refund any time before the order ships. It should also say how to cancel (phone, email). |
| 8 | Privacy policy | MISSING | none | No privacy page exists. The footer links to `/privacy-policy`, which returns 404. The site collects data through the quote form, contact form, newsletter form, cart (browser storage) and Stripe Checkout. |
| 9 | Terms of Sale | FIX | `app/legal/terms-of-sale/page.tsx` | Has orders, prices, tax and payment. Warranty section reads "Further warranty and liability terms are to be added here before launch." Missing: governing law, limitation of liability, research-use-only and export statements. |
| 10 | Checkout shows policy links and a short line | FIX | `components/cart/CartDrawer.tsx`, `lib/server/checkout.ts` | The cart shows the freight notice above the Checkout button but no links to the policies and no "you agree" line. Stripe Checkout requires ticking a terms box (`consent_collection`) and shows the freight notice by the pay button; the terms link there comes from the Stripe Dashboard setting. |
| 11 | Accepted payment methods shown | FIX | `app/legal/terms-of-sale/page.tsx` | Terms of Sale says "card or US bank transfer (ACH)". Card brands are not named, and nothing is shown in the footer or the cart. |
| 12 | Currency shown as USD | FIX | `components/ProductCard.tsx`, `components/cart/CartDrawer.tsx`, product page | The incubator price table says "List prices in USD". Product cards, the price above the buy buttons and the cart show "$" only. |
| 13 | HTTPS, no broken links, no placeholder text | FIX | several | See "Item 13 details" below. |
| 14 | No fictional products | PASS | `lib/products.ts` | The eight placeholder products were removed in commit `46a059e`. A search for their names finds nothing in the site code. Two leftovers that refer to them are listed under item 13. |
| 15 | No unbacked claims | FIX | several | See "Item 15 details" below. |
| 16 | Statement descriptor | PASS (owner to confirm) | `lib/server/checkout.ts` | The code sets no descriptor, so Stripe uses the account's own. That is the normal setup. The owner sets "BT ENGINE LAB" in the Dashboard. I could not check the Dashboard. |

## Item 13 details

| Finding | Where |
|---|---|
| Footer links to `/privacy-policy` and `/terms`; both return 404. They are on every page. | `components/Footer.tsx` |
| Every legal page shows an amber banner: "TODO: placeholder text — review with counsel before launch". | `components/LegalPage.tsx` |
| Footer lists five product categories that now have no products (Proteomics Instruments, Chromatography, Mass Spectrometry, Consumables & Reagents, Sample Prep). The links load an empty list. | `components/Footer.tsx` |
| Every product page has "Product Datasheet" and "User Manual" buttons that go nowhere (`href="#"`). | `app/products/[slug]/page.tsx` |
| The Resources page lists 3 articles with dates and read times. Every article page says "This article is a placeholder." | `app/resources/page.tsx`, `app/resources/[slug]/page.tsx` |
| The newsletter form component sends the address nowhere. Correction: no page uses it, so visitors never see it. | `components/NewsletterSignup.tsx` |
| The sitemap and metadata default to `https://btenginelabllc.com`; the live site is `www.btenginelab.com`. Whichever is right, the Stripe account's website URL must match it. | `app/sitemap.ts`, `lib/metadata.ts` |
| HTTPS: `http://www.btenginelab.com` redirects to HTTPS and the HTTPS site answers 200. No "lorem ipsum" anywhere. | live site |

## Item 15 details

"Unbacked" here means nothing in the repository supports the claim. The owner may be able to back some of them.

| Claim | Where | Suggested action |
|---|---|---|
| "Trusted by researchers at leading institutions", with five generic labels such as "University Research Lab" | `app/page.tsx` | Remove. No customers are named or documented. |
| "In-stock items ship same or next business day" | `components/ValuePropGrid.tsx` | Owner decision. The store design says lead times are confirmed after the order, and 130 of 133 products are quote-only. |
| "Every product in our catalog is vendor-vetted for manufacturing quality, lot-to-lot consistency…" and the same idea on the About page ("Your results depend on your reagents") | `components/ValuePropGrid.tsx`, `app/about/page.tsx` | Owner decision. The catalog has no reagents. |
| "Reference contacts at peer institutions using similar setups" | `app/services/page.tsx` | Owner decision. |
| Services and Solutions pages describe product lines that are not in the catalog: proteomics platforms, nano-LC, UHPLC, Q-TOF, Orbitrap, 2D gel, sequencing reagents, flow cytometry consumables, enzymes, assay kits. "BT Engine Lab carries curated instruments and consumables at every stage of the proteomics pipeline." | `app/services/page.tsx`, `app/solutions/*` | Rewrite to what is sold, or reword as sourcing on request. The proteomics page says "carries", which is not true today. |
| Site tagline "Life Science & Proteomics Equipment Supplier" and the default description listing "proteomics instruments, chromatography systems, and consumables" | `app/layout.tsx`, `lib/metadata.ts`, `components/Footer.tsx` | Rewrite to match the catalog. |
| "can accommodate … temperature-sensitive or international orders on request" | `app/about/page.tsx` | Owner decision. Online checkout is US only; this refers to quotes. |
| Founder's background "rooted in life science procurement" | `app/about/page.tsx` | Owner to confirm. Not checked. |

Not found: "authorized distributor", ISO or other certification claims, reviews, star ratings, customer logos. The testimonial section was removed in commit `a460e1a`.

## Not checked

- A full Stripe test-mode checkout. It needs the owner's test keys in `.env.local`, which I don't handle.
- The Stripe Dashboard settings (business name, descriptor, support contact, policy URLs).
- Whether the contact and quote forms deliver messages. That depends on the webhook set in the environment.

## Owner decisions needed before the fixes

1. Public support email address. The site has none; I won't invent one.
2. Return window (suggested: 30 days from delivery).
3. Restocking fee (suggested: 15%, or none).
4. Who pays return freight when the item is not defective (suggested: the buyer).
5. Refund processing time (suggested: within 10 business days of receiving the return).
6. Business address. The site shows a residential apartment, "6200 Variel Ave, Apt 617". Stripe accepts it, but a business or suite address reads as more established to B2B buyers and some reviewers. Keep it or replace it?
7. Which domain is the real one: `btenginelab.com` or `btenginelabllc.com`.
8. The claims marked "Owner decision" under item 15: back them, reword them or remove them.
9. Resources section: hide it until real articles exist, or keep it.

## Status after the fixes

Checked on `localhost:3001` on 2026-12-15: 159 tests pass, lint has 0 errors, the build succeeds, and a crawl of 176 pages found no broken internal link.

| # | Requirement | Before | After | What changed |
|---|---|---|---|---|
| 1 | Legal business name | FIX | PASS | Every policy page opens with "BT Engine Lab LLC", the address and the phone. The footer shows the legal name above the address. |
| 2 | Contact details | FIX | FIX (owner) | Footer now also shows business hours. Still no email: `supportEmail` in `lib/business.ts` is empty until the owner sets it, and then it appears in the footer and on every policy page. |
| 3 | Descriptions and prices | PASS | PASS | No change. |
| 4 | Refund policy | MISSING | PASS | New "Refunds" section: when, how to ask, timing, card and ACH. |
| 5 | Return policy | MISSING | PASS | Window, condition, RMA steps, return freight, restocking fee, non-returnable items. Uses the suggested values. |
| 6 | Shipping policy | FIX | PASS | Freight invoice through Stripe, lead times, damaged-shipment claims. Carriers are not named; that is an owner item. |
| 7 | Cancellation policy | PASS | PASS | Now says how to cancel. |
| 8 | Privacy policy | MISSING | PASS | New page at `/legal/privacy`. |
| 9 | Terms of Sale | FIX | PASS | Added seller identity, quote-only items, warranty pass-through, limitation of liability, intended use, export, California law. |
| 10 | Policy line at checkout | FIX | PASS | The cart shows "By placing this order you agree to our Terms of Sale, Returns & Refunds policy and Shipping policy" under the Checkout button. Stripe Checkout shows links to the Terms of Sale and Returns policy beside its required checkbox. |
| 11 | Payment methods | FIX | PASS | Named in the footer, the cart, buyable product pages and the Terms of Sale. |
| 12 | USD | FIX | PASS | "USD" on priced product cards, the product price, the cart subtotal and the footer. |
| 13 | Broken links and placeholder text | FIX | PASS | Dead footer links, the TODO banner, the dead document buttons, the empty-category links and the placeholder Resources pages are gone. |
| 14 | No fictional products | PASS | PASS | No change. |
| 15 | Unbacked claims | FIX | FIX (owner) | Removed the "Trusted by" strip. Corrected the site description, the same-day shipping claim, the international-orders line and the proteomics "carries" line. The rest are left for the owner; see below. |
| 16 | Statement descriptor | PASS (owner) | PASS (owner) | No change. Set in the Stripe Dashboard. |

### Claims left for the owner

- "Every product in our catalog is vendor-vetted for manufacturing quality, lot-to-lot consistency…" (`components/ValuePropGrid.tsx`) and the similar lines in `app/about/page.tsx`.
- "Institutional pricing, volume discounts, and purchase-order billing" (`components/ValuePropGrid.tsx`).
- "Reference contacts at peer institutions using similar setups" and the nano-LC, UHPLC, Q-TOF and Orbitrap consultation text (`app/services/page.tsx`).
- The four Solutions pages still describe proteomics, genomics, cell biology and biochemistry product lines that are not in the catalog. Only the sentence saying the company "carries" them was changed.
- The founder's background on the About page.

### Still not checked

- A Stripe test-mode checkout. There is no `.env.local`, so `/api/checkout` answers "Online checkout is not available yet". The policy text sent to Stripe is covered by a unit test only.
- The Stripe Dashboard settings.
- Delivery of contact and quote form messages.
