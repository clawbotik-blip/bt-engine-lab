# Task: Import the LW Scientific catalog (120 products) into the BT Engine Lab site

Paste this file into Claude Code from the `bt-engine-lab` repo root, or tell it:
"Follow data/lw-scientific/IMPORT-INSTRUCTIONS.md".

## Source files (in this folder)

- `lw-scientific-products.json`: 120 products, already shaped like the `Product` interface in `lib/products.ts`, plus some extra fields (listed below).
- `lw-scientific-price-list.csv`: the same data as a flat sheet, for review or editing in Excel. The JSON is the source of truth.

Data was collected 2026-12-15 from TEquipment's public LW Scientific price list (https://www.tequipment.net/LW-Scientific-pricelist/).

### Extra fields not in `Product` today

| field | meaning |
|---|---|
| `subcategory` / `subcategorySlug` | LW product type: Centrifuges (32), Microscopes (42), Microscope Cameras (13), Incubators (5), Cell Counters (5), Dry Baths (3), Water Baths (3), Vortex Mixers (3), Slide Preparation (3), Microscope Illumination (3), Shakers and Rockers (2), Refractometers (2), Slide Warmers (2), Tachometers (1), Tube Rotators (1) |
| `price_usd` | TEquipment's public selling price, in USD. **This is a reference price, not BT Engine Lab's price.** It is `null` for the 6 items with no published price (`priceNote: "Request a quote"`). |
| `inStock` | TEquipment's stock status on 2026-12-15 (all `true`). |
| `images` | 1–4 product photos (Cloudinary URLs). `imageUrl` = `images[0]`. All 135 URLs were checked and load (min 300 px). |
| `sourceUrl` | The product page the data came from. |

`description` is intentionally empty. `applications` and `specifications` are also empty.

## Steps

1. **Branch.** Work on a new branch `feature/lw-scientific-catalog`. Do not commit to `main`.

2. **Download the photos into the repo.** Don't hotlink Cloudinary.
   - Save each image to `public/images/products/lw-scientific/<slug>-<n>.<ext>`. Several products share the same photo, so download each unique URL once and reuse it.
   - Rewrite `imageUrl`/`images` to the local `/images/products/lw-scientific/...` paths.
   - If a download fails, keep the remote URL and list it in the summary.

3. **Add the data.**
   - Create `lib/products-lw-scientific.ts`, export `lwScientificProducts: Product[]`, and merge it into `products` in `lib/products.ts`. Do not paste 120 items inline into the existing file.
   - Extend `Product` with the optional fields `subcategory?`, `subcategorySlug?`, `images?: string[]`, `referencePriceUsd?: number | null` and `inStock?: boolean`. Map `price_usd` → `referencePriceUsd`.
   - Keep `categorySlug: "lab-equipment"` so the products show up under the existing Lab Equipment filter. Add a subcategory filter to `FilterSidebar` (`?sub=centrifuges`, etc.).
   - Drop `sourceUrl` from anything rendered on the site. It may stay in the data file as an internal reference.

4. **Write original descriptions.** For every product, write `description` (2–3 sentences) and 3–5 `applications` in BT Engine Lab's own voice, based on `shortDescription` and the model name.
   - Don't copy text from TEquipment or other retailer sites.
   - Don't invent specs that aren't in `shortDescription`.
   - Fill `specifications` only with facts present in `shortDescription` (e.g. capacity, max rpm, voltage).

5. **Pricing / Stripe (important).** Per `docs/superpowers/specs/2026-12-15-stripe-store-design.md`, the rule is "no invented prices". `referencePriceUsd` is a competitor's retail price, not ours. So:
   - Do **not** make these products buyable through Stripe yet. Render them as quote-only ("Request a Quote").
   - Add a constant `SHOW_LW_REFERENCE_PRICES = false`. When the owner flips it to true, show "From $X" as a reference only.
   - Leave a TODO noting that real dealer pricing from LW Scientific must replace these values before checkout is enabled.

6. **Product pages.** Show an image gallery when `images.length > 1`. Variants that share a family photo (e.g. the 9 E8 centrifuge variants) stay as separate products, each with its own SKU.

7. **Checks.** Run `npm run build` and `npm run lint` (fix any errors). Spot-check on `localhost:3001`:
   - `/products?category=lab-equipment`
   - one centrifuge page, one microscope page, and one quote-only item (e.g. `lw-scientific-i4m-bn4a-isl3`)

   Make sure `app/sitemap.ts` includes the new slugs.

8. **Report back.** Report the number of products imported, images downloaded or failed, and any build warnings. Don't merge. Open a PR for review.

## Note on photos

These are LW Scientific's official product photos, as hosted by a retailer. Before going live, confirm with LW Scientific (or your dealer agreement) that BT Engine Lab may use their product images and model names. Dealers normally get a media kit for this.
