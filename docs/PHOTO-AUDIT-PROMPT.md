# Task: Audit and replace low-quality product photos on the BT Engine Lab site

Work in the `bt-engine-lab` repo. Create a new branch `fix/product-photos` from the current branch. Don't commit to `main`, and don't merge. Open a PR when done.

## Goal

Every product and category image on the site should be:
- sharp
- at least 1200 px on the long side
- a clean product shot, ideally on a white or neutral background
- **of the actual product it is shown with**

Replace every image that fails any of these.

## 1. Audit (report before changing anything)

Collect every image the site renders:
- `imageUrl`/`images` in `lib/products.ts`
- `categories[].imageUrl`
- `lib/products-lw-scientific.ts`, if the LW Scientific import has been done
- anything under `public/images/`
- hard-coded `<img>`/`<Image>` in `app/` and `components/`

For each image, record in `docs/photo-audit.md`:
- where it's used
- pixel size (download it and read the real dimensions, e.g. with `sharp` or `sips`)
- file size
- whether it's blurry, compressed or a catalog scan
- whether it's a watermarked, cropped screenshot
- whether it's **reused for several different products**
- whether it **actually shows that product**

Mark each one: `OK` / `REPLACE (low quality)` / `REPLACE (wrong product)`.

Known issues to confirm:
- **8 placeholder products reuse the same 6 Unsplash photos.** For example, the Unsplash photo `photo-1614935151651` is used for the X500 analyzer, the NanoSpray tips and the Proteomics category. None of these photos show the actual product.
- **4 incubator series use local catalog JPGs** (`public/images/products/*_catalog.jpg`). These are likely scans or crops from a catalog. Check their resolution.
- **LW Scientific products** use TEquipment's Cloudinary images at `q_auto`. Some are small or are screenshots (e.g. `Screenshot_2023-04-11_*.png`, `megavid-microscope-camera_673x67.jpg`).

## 2. Find better photos

Rules for each product, in this order:

1. **Real branded products** (Cleatech, ShelLab/Sheldon Manufacturing, LW Scientific):
   - Search the **manufacturer's own website** first (cleatech.com, shellab.com, lwscientific.com) for the official high-resolution product image. Match the exact model or series.
   - A distributor's page is a fallback only if it shows the same official image at higher resolution.
   - Never use a photo of a different model.
2. **Placeholder / fictional products** (ProteoTech X500, SepTech PG2000, SpinTech UltraSpin 24K, BioAmp QuantPlex 96, ChromPure Nexera, BioPrep kits, MSAccess tips):
   - No real photo of these products exists, so **don't pass off another company's product photo as one of them**.
   - Instead, pick a high-quality, freely licensed photo of the right *kind* of equipment from Unsplash or Pexels (e.g. a real refrigerated centrifuge for the centrifuge).
   - Use a different photo for each product.
   - Then list these products in the report under "Needs owner decision": they should be replaced with real catalog items or removed before launch.
3. **Category images:** use freely licensed photos (Unsplash or Pexels) that show the category clearly. Use a different photo for each category and don't reuse product photos.

Minimum quality for a replacement:
- ≥1200 px on the long side
- not upscaled
- no watermark
- not a screenshot, and no text overlays

If nothing qualifies, keep the current image and say so in the report. Don't invent or AI-generate product photos.

## 3. Replace

- Download each chosen image into `public/images/products/<brand>/<slug>[-n].<ext>` (categories go in `public/images/categories/`). Hotlinking is not OK.
- Convert to WebP or high-quality JPG, max 2000 px on the long side. Keep the original aspect ratio and don't crop off parts of the product.
- Update the data files to the new local paths. Remove now-unused hosts from `next.config.ts` `remotePatterns` only if nothing else uses them.
- Create `public/images/IMAGE-SOURCES.md` (or a JSON manifest) recording for every image:
  - the source page URL
  - the direct image URL
  - the owner (e.g. "Cleatech official site")
  - the license or terms ("Unsplash License", "manufacturer product image, dealer use to confirm", etc.)
  - the date downloaded

## 4. Verify

- `npm run build` and `npm run lint` pass.
- Run the dev server on port **3001** and check visually:
  - home page
  - `/products`
  - every category filter
  - one product page of each brand
- Confirm no broken images (check the browser console and network tab) and no two different products showing the same photo.
- Take before/after screenshots of `/products` and save them to `docs/photo-audit/`.

## 5. Report back

Give a summary:
- how many images were audited, replaced, or kept
- which products still lack a real photo
- the "Needs owner decision" list
- any manufacturer images whose usage rights the owner should confirm with the brand (normally covered by a dealer agreement or media kit)
