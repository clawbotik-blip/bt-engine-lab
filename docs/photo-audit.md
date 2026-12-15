# Product photo audit

Audit date: 2026-12-15. Branch: `fix/product-photos` (from `feature/lw-scientific-catalog`). This is the state **before** any replacement.

Method: every image the site renders was collected from `lib/products.ts` (products and categories), `lib/products-lw-scientific.ts`, `public/images/` and hard-coded `<Image>`/`<img>` tags in `app/` and `components/`. Pixel sizes were read from the actual files (the Unsplash photos were downloaded at the size the site requests and at full size). Sharpness, text overlays and whether a photo shows its product were judged by eye on contact sheets, so fine blur at full size may be missed.

## Summary

| Group | Images | OK | Replace |
|---|---|---|---|
| Unsplash stock (6 photos, 16 uses) | 6 | 0 | 6 |
| Incubator catalog crops | 4 | 0 | 4 |
| LW Scientific photos | 135 | 5 | 130 |
| Logos (`public/logo/*.svg`) | 5 | 5 | 0 |
| **Total** | **150** | **10** | **140** |

Main findings:

- **Stock photos stand in for products.** Six Unsplash photos cover 8 products, 6 categories and 2 page banners. None shows the product it is listed with. They are requested at 800–900 px wide; the originals are 3000–5472 px.
- **The four incubator photos are crops from a catalog page**, 310–360 px wide and 10–21 KB, with stray table lines and text at the edges.
- **LW Scientific photos are clean official shots but small.** 130 of 135 are under 1200 px on the long side (most are 759×677). 26 are diagrams, charts or manual screenshots with text.
- **Shared photos.** 23 lead photos are shared by 96 of the 120 LW products. The import kept one family photo per model family, as its instructions said. For 11 of those the photo shows a different configuration from some of the products using it.
- **Brand label to check.** The SCO, SMI and SSI incubator series are listed under the brand "Cleatech", but SCO/SMI/SRI/SSI are Shel Lab (Sheldon Manufacturing) model families. Only SRI is labelled "ShelLab".

## 1. Unsplash stock photos

| Photo | Shows | Size requested / original | Size at request | Used for | Reused | Shows the product | Verdict |
|---|---|---|---|---|---|---|---|
| `photo-1532187863486-abf9dbad1b69` | pipette over a tube rack | 800×533 / 5184×3456 | 72 KB | Lab Equipment category; UltraSpin 24K centrifuge | Yes, 2 uses | No | REPLACE (wrong product) |
| `photo-1614935151651-0bea6508db6b` | gloved hands pipetting | 800×502 / 4204×2637 | 57 KB | Proteomics category; X500 analyzer; NanoSpray tips; home page banner (900 px) | Yes, 4 uses | No | REPLACE (wrong product) |
| `photo-1579154204601-01588f351e67` | lab corridor with analyzers | 800×533 / 5184×3456 | 91 KB | Chromatography category; QuantPlex 96 PCR system | Yes, 2 uses | No | REPLACE (wrong product) |
| `photo-1583911860205-72f8ac8ddcbe` | researcher at a bench | 800×533 / 5002×3335 | 96 KB | Mass Spectrometry category; PG2000 gel system; proteomics page banner (900 px) | Yes, 3 uses | No | REPLACE (wrong product) |
| `photo-1532094349884-543bc11b234d` | glass beakers | 800×533 / 5472×3648 | 54 KB | Consumables category; TotalExtract kit | Yes, 2 uses | No | REPLACE (wrong product) |
| `photo-1576086213369-97a306d36557` | fluorescence micrograph of cells | 800×800 / 3000×3000 | 76 KB | Sample Prep category; Nexera UHPLC; ProteaseBlock cocktail | Yes, 3 uses | No | REPLACE (wrong product) |

No watermark or screenshot among these. They are sharp; the problem is what they show and that each is used several times.

## 2. Incubator catalog crops (`public/images/products/`)

| File | Size | File size | Used for | Quality | Shows the product | Verdict |
|---|---|---|---|---|---|---|
| `co2_incubator_catalog.jpg` | 310×300 | 10 KB | SCO Series CO₂ incubators | Catalog page crop, heavily compressed, page text and table lines visible | Yes (series photo) | REPLACE (low quality) |
| `microbiological_incubator_catalog.jpg` | 310×300 | 19 KB | SMI Series microbiological incubators | Catalog page crop, heavily compressed, page text and table lines visible | Yes (series photo) | REPLACE (low quality) |
| `refrigerated_incubator_catalog.jpg` | 310×320 | 21 KB | SRI Series refrigerated incubators | Catalog page crop, heavily compressed, page text and table lines visible | Yes (series photo) | REPLACE (low quality) |
| `shaking_incubator_catalog.jpg` | 360×340 | 19 KB | SSI Series shaking incubators | Catalog page crop, heavily compressed, page text and table lines visible | Yes (series photo) | REPLACE (low quality) |

## 3. Hard-coded images

| Where | Image | Verdict |
|---|---|---|
| `app/page.tsx:113` (home banner) | Unsplash `photo-1614935151651`, 900 px | REPLACE (same photo as 3 other uses) |
| `app/solutions/proteomics/page.tsx:131` | Unsplash `photo-1583911860205`, 900 px | REPLACE (same photo as 2 other uses) |
| `app/brand/page.tsx:80` | `public/logo/*.svg` (5 vector logos) | OK |
| `components/ProductCard.tsx`, `CategoryCard.tsx`, `ProductGallery.tsx` | render the data-file images above | n/a |

## 4. LW Scientific photos (`public/images/products/lw-scientific/`)

Source: a retailer's copy of LW Scientific's photos, downloaded 2026-12-15. No watermarks. "Products" is how many of the 120 products show the photo; "Lead for" is how many use it as their main photo.

| File | Size | File size | Products | Lead for | Notes | Verdict |
|---|---|---|---|---|---|---|
| `biovid-4k-1.jpg` | 747×666 | 46 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `biovid-4k-2.jpg` | 747×666 | 26 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `biovid-4k-3.jpg` | 747×666 | 39 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `biovid-4k-4.jpg` | 747×666 | 37 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `biovid-4k-monitor-1.jpg` | 673×594 | 15 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `biovid-4k-monitor-2.png` | 1055×478 | 134 KB | 1 | 0 | source file is named as a screenshot; connection diagram | REPLACE (low quality) |
| `biovid-hd-1080-plus-1.jpg` | 759×677 | 42 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `biovid-hd-1080-plus-2.jpg` | 759×677 | 52 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `biovid-hd-1080-plus-3.jpg` | 759×677 | 44 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `biovid-hd-1080-plus-4.jpg` | 759×677 | 46 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `biovid-hd-1080-plus-monitor-1.jpg` | 673×600 | 17 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `biovid-hd-1080-plus-monitor-2.png` | 855×420 | 61 KB | 1 | 0 | source file is named as a screenshot; composite with caption text | REPLACE (low quality) |
| `biovidkit-1.jpg` | 673×600 | 20 KB | 3 | 3 | same kit photo for two different microscope-and-camera packages | REPLACE (wrong product for some versions) |
| `biovidkit-2.jpg` | 855×420 | 20 KB | 3 | 0 | composite with caption text | REPLACE (low quality) |
| `blood-rocker-1.jpg` | 759×677 | 17 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `blood-rocker-2.jpg` | 759×677 | 19 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `blood-rocker-3.jpg` | 759×677 | 12 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `blood-rocker-4.jpg` | 759×677 | 12 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `bvp-scrn-1163-1.jpg` | 675×675 | 24 KB | 1 | 1 | "Monitor Only" text overlay | REPLACE (low quality) |
| `bvp-scrn-1163-2.jpg` | 675×696 | 29 KB | 1 | 0 | "Monitor Only" text overlay | REPLACE (low quality) |
| `bvp-scrn-1163-3.jpg` | 673×600 | 29 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `bvp-scrn-1163-4.jpg` | 673×600 | 25 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `cna-tach-dhh7-1.jpg` | 719×641 | 25 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `combo-v24t-1.jpg` | 759×677 | 41 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `combo-v24t-2.jpg` | 759×677 | 50 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `combo-v24t-3.jpg` | 759×677 | 35 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `combo-v24t-4.jpg` | 759×677 | 9 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `cpl-fxdr-05s3-1.jpg` | 535×477 | 20 KB | 3 | 3 | very small | REPLACE (low quality) |
| `cpl-fxdr-05s3-2.png` | 1011×793 | 152 KB | 3 | 0 | instruction infographic | REPLACE (low quality) |
| `cpl-fxdr-05s3-3.png` | 1018×438 | 120 KB | 3 | 0 | instruction infographic | REPLACE (low quality) |
| `ctl-difd-08kp-1.jpg` | 759×677 | 20 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `ctl-difd-08kp-2.jpg` | 719×641 | 15 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `ctl-difd-08kp-3.jpg` | 719×641 | 21 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `ctl-difd-08kp-4.png` | 1022×384 | 82 KB | 1 | 0 | labelled diagram | REPLACE (low quality) |
| `ctl-difm-05ky-1.jpg` | 759×677 | 16 KB | 3 | 3 | clean product shot | REPLACE (low quality) |
| `ctl-difm-05ky-2.jpg` | 999×389 | 34 KB | 3 | 0 | labelled diagram | REPLACE (low quality) |
| `ctl-hemm-gldr-1.jpg` | 719×641 | 22 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `ctl-refm-br32-1.jpg` | 719×641 | 13 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `ctl-refm-br32-2.jpg` | 719×641 | 28 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `ctl-refm-br32-3.jpg` | 719×641 | 43 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `ctl-refm-br32-4.png` | 972×197 | 27 KB | 2 | 0 | labelled diagram | REPLACE (low quality) |
| `ctl-refm-prsg-1.jpg` | 719×641 | 13 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `ctl-refm-prsg-2.jpg` | 719×641 | 28 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `dbl-08pl-50dp-1.jpg` | 1404×936 | 44 KB | 3 | 3 | clean product shot | OK |
| `dbl-08pl-50dp-2.jpg` | 454×423 | 21 KB | 3 | 0 | very small | REPLACE (low quality) |
| `dbl-08pl-50dp-3.png` | 1036×617 | 66 KB | 3 | 0 | screenshot of a manual page | REPLACE (low quality) |
| `digital-rotator-1.jpg` | 759×677 | 52 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `digital-rotator-2.jpg` | 758×677 | 48 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `digital-rotator-3.jpg` | 759×677 | 8 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `digital-rotator-4.png` | 867×335 | 56 KB | 1 | 0 | labelled diagram | REPLACE (low quality) |
| `dm-dual-mag-1.jpg` | 759×677 | 17 KB | 4 | 4 | one stand shown for pole-stand, LED-stand and flex-arm versions | REPLACE (wrong product for some versions) |
| `dm-dual-mag-2.png` | 951×541 | 57 KB | 4 | 0 | labelled diagram | REPLACE (low quality) |
| `e8-1.jpg` | 798×709 | 39 KB | 4 | 4 | clean product shot | REPLACE (low quality) |
| `e8-2.png` | 759×677 | 166 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `e8-3.png` | 710×582 | 37 KB | 4 | 0 | g-force chart | REPLACE (low quality) |
| `e8-combination-1.jpg` | 798×711 | 32 KB | 4 | 4 | clean product shot | REPLACE (low quality) |
| `e8-combination-2.jpg` | 759×677 | 32 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `e8-combination-3.jpg` | 1037×444 | 63 KB | 4 | 0 | instruction infographic | REPLACE (low quality) |
| `e8-portafuge-1.jpg` | 756×678 | 35 KB | 4 | 4 | clean product shot | REPLACE (low quality) |
| `e8-portafuge-2.jpg` | 759×677 | 62 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `e8-portafuge-3.jpg` | 759×677 | 55 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `edm-mm3a-dal3-1.jpg` | 759×677 | 28 KB | 5 | 5 | plain monocular shown for teaching-head versions | REPLACE (wrong product for some versions) |
| `edm-mm3a-dal3-2.png` | 1017×456 | 100 KB | 5 | 0 | labelled diagram | REPLACE (low quality) |
| `fwl-015l-d053-1.jpg` | 759×677 | 24 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `fwl-015l-d053-2.jpg` | 759×677 | 25 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `fwl-015l-d053-3.jpg` | 759×677 | 13 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `fwl-015l-d053-4.jpg` | 759×677 | 27 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `i4-infinity-1.jpg` | 759×677 | 39 KB | 5 | 5 | one head shown for binocular and trinocular versions | REPLACE (wrong product for some versions) |
| `i4-infinity-2.png` | 367×239 | 12 KB | 5 | 0 | objectives table; very small | REPLACE (low quality) |
| `i4-infinity-3.png` | 1053×534 | 90 KB | 5 | 0 | labelled diagram | REPLACE (low quality) |
| `i4-lumin-1.jpg` | 689×615 | 14 KB | 3 | 3 | one head shown for binocular and trinocular versions | REPLACE (wrong product for some versions) |
| `i4-semen-1.jpg` | 759×677 | 34 KB | 3 | 3 | one head shown for binocular and trinocular versions | REPLACE (wrong product for some versions) |
| `i4-semen-2.jpg` | 719×641 | 42 KB | 3 | 0 | clean product shot | REPLACE (low quality) |
| `i4-semen-3.jpg` | 759×677 | 17 KB | 3 | 0 | clean product shot | REPLACE (low quality) |
| `icl-010l-d031-1.jpg` | 450×401 | 17 KB | 4 | 4 | very small | REPLACE (low quality) |
| `icl-010l-d031-2.jpg` | 798×532 | 31 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `icl-010l-d031-3.png` | 996×421 | 120 KB | 4 | 0 | labelled diagram | REPLACE (low quality) |
| `ill-flr7-1071-1.jpg` | 719×641 | 35 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `ill-flr7-1071-2.jpg` | 719×641 | 36 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `ill-flr7-1071-3.jpg` | 719×641 | 24 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `ill-leds-r603-1.jpg` | 719×641 | 27 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `ill-leds-r603-2.jpg` | 719×641 | 24 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `ill-ledv-r483-1.jpg` | 719×641 | 27 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `ill-ledv-r483-2.jpg` | 719×641 | 24 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `inm-b04a-ipl3-1.jpg` | 759×677 | 37 KB | 5 | 5 | one head shown for binocular and trinocular, 4- and 5-objective versions | REPLACE (wrong product for some versions) |
| `inm-b04a-ipl3-2.png` | 759×677 | 147 KB | 5 | 0 | clean product shot | REPLACE (low quality) |
| `inm-b04a-ipl3-3.png` | 759×677 | 128 KB | 5 | 0 | clean product shot | REPLACE (low quality) |
| `inm-b04a-ipl3-4.png` | 759×677 | 100 KB | 5 | 0 | clean product shot | REPLACE (low quality) |
| `l1m-t04a-dph3-1.jpg` | 673×600 | 26 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `l1m-t04a-dph3-2.jpg` | 719×641 | 30 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `m5c-08su-15t1-1.jpg` | 759×677 | 38 KB | 5 | 5 | same exterior for four rotor configurations | REPLACE (low quality) |
| `m5c-08su-15t1-2.png` | 1025×650 | 113 KB | 5 | 0 | screenshot of a manual page | REPLACE (low quality) |
| `megavid-1.jpg` | 673×673 | 18 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `mhc-2412-77t1-1.jpg` | 759×677 | 33 KB | 5 | 5 | same exterior for four rotor configurations | REPLACE (low quality) |
| `mhc-2412-77t1-2.png` | 866×614 | 44 KB | 5 | 0 | rotor configuration chart | REPLACE (low quality) |
| `mhc-2412-77t1-3.png` | 884×593 | 54 KB | 5 | 0 | g-force chart | REPLACE (low quality) |
| `minivid-usb-1.jpg` | 639×570 | 34 KB | 3 | 3 | clean product shot | REPLACE (low quality) |
| `minivid-usb-2.jpg` | 719×641 | 37 KB | 3 | 0 | clean product shot | REPLACE (low quality) |
| `minivid-usb-3.jpg` | 719×641 | 33 KB | 3 | 0 | clean product shot | REPLACE (low quality) |
| `minivid-wifi-1.jpg` | 759×677 | 21 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `minivid-wifi-2.jpg` | 759×677 | 25 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `minivid-wifi-3.jpg` | 759×677 | 26 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `minivid-wifi-4.jpg` | 759×677 | 22 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `muc-06ht-15t3-1.jpg` | 608×560 | 24 KB | 4 | 4 | clean product shot | REPLACE (low quality) |
| `muc-06ht-15t3-2.jpg` | 673×673 | 28 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `muc-06ht-15t3-3.jpg` | 673×673 | 24 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `muc-06ht-15t3-4.jpg` | 673×673 | 23 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `mxl-tmv7-7pl1-1.jpg` | 759×677 | 16 KB | 3 | 3 | clean product shot | REPLACE (low quality) |
| `mxl-tmv7-7pl1-2.png` | 727×401 | 44 KB | 3 | 0 | two products with captions | REPLACE (low quality) |
| `r3m-bn4a-dal3-1.jpg` | 759×677 | 30 KB | 9 | 9 | binocular scope shown for monocular, trinocular, dual-head and portable versions | REPLACE (wrong product for some versions) |
| `r3m-bn4a-dal3-2.jpg` | 759×677 | 33 KB | 9 | 0 | clean product shot | REPLACE (low quality) |
| `r3m-bn4a-dal3-3.jpg` | 759×677 | 30 KB | 9 | 0 | clean product shot | REPLACE (low quality) |
| `r3m-bn4a-dal3-4.jpg` | 1006×519 | 75 KB | 9 | 0 | labelled diagram | REPLACE (low quality) |
| `readywarm-station-1.jpg` | 759×677 | 14 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `readywarm-station-2.jpg` | 759×677 | 13 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `readywarm-station-3.jpg` | 759×677 | 24 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `readywarm-station-4.jpg` | 759×677 | 7 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `shl-ppf7-06f1-1.jpg` | 719×641 | 45 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `shl-ppf7-06f1-2.jpg` | 719×641 | 29 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `shl-ppf7-06f1-3.jpg` | 719×641 | 17 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `slide-warmer-1.jpg` | 1404×936 | 40 KB | 1 | 1 | clean product shot | OK |
| `slide-warmer-2.jpg` | 1404×936 | 49 KB | 1 | 0 | clean product shot | OK |
| `slide-warmer-3.jpg` | 1404×936 | 22 KB | 1 | 0 | clean product shot | OK |
| `slide-warmer-4.jpg` | 1404×936 | 25 KB | 1 | 0 | clean product shot | OK |
| `water-bath-1.jpg` | 453×472 | 12 KB | 3 | 3 | very small | REPLACE (low quality) |
| `water-bath-2.png` | 960×399 | 72 KB | 3 | 0 | labelled diagram | REPLACE (low quality) |
| `z4-zoom-1.jpg` | 759×677 | 25 KB | 7 | 7 | one stand shown for LED-stand, Embryo-GLO and flex-arm versions | REPLACE (wrong product for some versions) |
| `zcc-06ad-02t3-1.jpg` | 759×677 | 33 KB | 4 | 4 | clean product shot | REPLACE (low quality) |
| `zcc-06ad-02t3-2.jpg` | 719×641 | 28 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `zcc-06ad-02t3-3.jpg` | 719×641 | 16 KB | 4 | 0 | clean product shot | REPLACE (low quality) |
| `zcc-06ad-02t3-4.png` | 958×460 | 74 KB | 4 | 0 | labelled diagram | REPLACE (low quality) |
| `zip-iq-tt-1.jpg` | 759×677 | 13 KB | 1 | 1 | clean product shot | REPLACE (low quality) |
| `zip-iq-tt-2.jpg` | 759×677 | 27 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `zip-iq-tt-3.jpg` | 759×677 | 54 KB | 1 | 0 | clean product shot | REPLACE (low quality) |
| `zip-iq-tt-4.jpg` | 759×677 | 15 KB | 1 | 0 | clean product shot | REPLACE (low quality) |

## 5. Lead photos shared by several LW products

| Lead photo | Products sharing it |
|---|---|
| `r3m-bn4a-dal3-1.jpg` | 9: R3M-BN4A-DAL3, R3M-BN4A-DALP, R3M-BN4A-DPL3, R3M-DN4A-DAL3, R3M-MN4A-DAL3, R3M-TN4A-DAL3, R3M-TN4A-DALP, R3M-TN4A-DPL3, Revelation III |
| `z4-zoom-1.jpg` | 7: Z4 Zoom, Z4M-BZM7-7LL3, Z4M-BZM7-EML3, Z4M-BZM7-PA77, Z4M-TZM7-7LL3, Z4M-TZM7-EML3, Z4M-TZM7-PA77 |
| `edm-mm3a-dal3-1.jpg` | 5: EDM-MM3A-DAL3, EDM-MM4A-DAL3, EDM-TM3A-DAL3, EDM-TM4A-DAL3, Student Pro |
| `i4-infinity-1.jpg` | 5: i4 Infinity, i4M-BN4A-iPL3, i4M-BN4A-iSL3, i4M-TN4A-iPL3, i4M-TN4A-iSL3 |
| `inm-b04a-ipl3-1.jpg` | 5: iNM-B04A-iPL3, iNM-B05A-iPL3, iNM-T04A-iPL3, iNM-T05A-iPL3, Innovation |
| `m5c-08su-15t1-1.jpg` | 5: M5C-08SU-15T1, M5C-24AU-15T1, M5C-BKSU-15T1, M5C-BKSU-50T1, MX5 |
| `mhc-2412-77t1-1.jpg` | 5: MHC-2412-77T1, MHC-24HD-75T1, MMC-12MD-02T1, MMC-24MD-02T1, MX12 |
| `dm-dual-mag-1.jpg` | 4: DM Dual Mag, DMM-S12N-PA77, DMM-S13N-7LL3, DMM-S13N-PL77 |
| `e8-1.jpg` | 4: E8, E8C-U8AF-1503, E8C-U8AT-15T3, E8C-U8AV-1503 |
| `e8-combination-1.jpg` | 4: E8 Combination, E8C-U8AF-CR03, E8C-U8AT-CRT3, E8C-U8AV-CR03 |
| `e8-portafuge-1.jpg` | 4: E8 Portafuge, E8C-U8AF-150P, E8C-U8AT-15TP, E8C-U8AV-150P |
| `icl-010l-d031-1.jpg` | 4: iCL-010L-D031, iCL-020L-D071, iCL-030L-D101, USA Incubator |
| `muc-06ht-15t3-1.jpg` | 4: MUC-06HT-15T3, MUC-06ST-15T3, MUC-08AT-15T3, MXUTouch |
| `zcc-06ad-02t3-1.jpg` | 4: ZCC-06AD-02T3, ZCC-1206-77T3, ZCC-12HD-40T3, ZipCombo |
| `biovidkit-1.jpg` | 3: BioVIDKit, i4S-T4BV-iSL3, iNM-T4BV-iPL3 |
| `cpl-fxdr-05s3-1.jpg` | 3: CPL-FXDR-05S3, CPL-FXDR-10S3, CytoPrep |
| `ctl-difm-05ky-1.jpg` | 3: CTL-DIFM-05KY, CTL-DIFM-08KY, Manual Counter |
| `dbl-08pl-50dp-1.jpg` | 3: DBL-08PL-50DP, DBL-24PL-15DP, Dry Bath |
| `i4-lumin-1.jpg` | 3: i4 Lumin, i4S-EPB4-iPL3, i4S-EPT4-iPL3 |
| `i4-semen-1.jpg` | 3: i4 Semen, i4S-SEB4-iPL3, i4S-SET4-iPL3 |
| `minivid-usb-1.jpg` | 3: MiniVid USB, MVC-U5MP-EMTN, MVC-U6MP-USB3 |
| `mxl-tmv7-7pl1-1.jpg` | 3: MXL-TMV7-7PL1, MXL-TMV7-7RC1, TurboMixer |
| `water-bath-1.jpg` | 3: Water Bath, WBL-10LC-SSD1, WBL-20LC-SSD1 |

## 6. Before screenshots

`docs/photo-audit/before-products-1.jpg` and `before-products-2.jpg` show `/products` before any change.

## 7. What was changed (after)

Done on 2026-12-15 on branch `fix/product-photos`. Sources for every file are in `public/images/IMAGE-SOURCES.md`.

| Group | Before | After |
|---|---|---|
| Stock photos | 6 Unsplash photos hot-linked at 800–900 px, used 16 times | 16 different Unsplash photos, one per use, stored locally at 2000 px on the long side |
| Incubator series | 4 catalog crops, 310–360 px | SCO and SRI: Shel Lab official photos, 1200 px. SMI: Shel Lab official photos, 1000 px. SSI: unchanged |
| LW Scientific | 135 files, 5 at 1200 px or more, 26 diagrams or screenshots | 161 files, 48 at 1200 px or more, no diagrams or screenshots |
| LW lead photos at 1200 px or more | 4 of 120 products | 35 of 120 products |
| LW products sharing a lead photo | 96 products in 23 groups | 52 products in 15 groups |

### Replaced

- **8 placeholder products, 6 categories, 2 page banners**: each now has its own freely licensed Unsplash photo of the right kind of equipment. None is a photo of the listed product.
- **SCO, SMI, SRI incubator series**: official photos from shellab.com, with a gallery of 4–5 models from the series.
- **LW Scientific**: 66 official photos from lwscientific.com added, 40 files removed (26 diagrams, charts and screenshots; the rest superseded). 93 of 120 product galleries changed. Where LW Scientific assigns a photo to a specific version (for example E8 fixed, variable and touch; MX5 rotors; Z4 stands; 10, 20 and 30 litre incubators), that version now leads with its own photo.
- `next.config.ts`: `images.unsplash.com` and `placehold.co` removed from the allowed image hosts. Nothing uses them any more.

### Kept, and why

- **SSI shaking incubators** (`shaking_incubator_catalog.jpg`, 360×340): Shel Lab's site has no SSI pages, and no official photo at 1200 px was found. A distributor listing describes the SSI5 as discontinued.
- **113 LW Scientific files under 1200 px**: LW Scientific's own site serves most product photos at 759×677, the same size as the copies already here. Larger versions exist only on its "no charge replacement" pages, with a caption printed into the image, so they were not used.
- **Zip-IQ TT**: the only large official photos show the pink edition, so the current photo stays.
- **5 logo SVGs**: fine as they are.

### Deviations from the instructions

- **SMI series uses 1000 px photos**, below the 1200 px minimum for replacements. The alternative was keeping a 310 px catalog crop.
- **Some LW versions now lead with an official 759 px photo of the correct version** (for example MX5 rotor versions, Z4 stands, ZipCombo rotors, water bath sizes). These are below 1200 px but replace a photo of a different version.
- **Diagrams and charts were removed from galleries, not replaced.** They are still in git history if wanted back.

### Lead photos still shared

Each group below shows one photo for several products, because LW Scientific publishes one photo for them.

| Lead photo | Products |
|---|---|
| `r3m-bn4a-dal3-1.jpg` | 6: R3M-BN4A-DAL3, R3M-BN4A-DPL3, R3M-DN4A-DAL3, R3M-TN4A-DAL3, R3M-TN4A-DPL3, Revelation III |
| `edm-mm3a-dal3-1.jpg` | 5: EDM-MM3A-DAL3, EDM-MM4A-DAL3, EDM-TM3A-DAL3, EDM-TM4A-DAL3, Student Pro |
| `i4-infinity-1.jpg` | 5: i4 Infinity, i4M-BN4A-iPL3, i4M-BN4A-iSL3, i4M-TN4A-iPL3, i4M-TN4A-iSL3 |
| `inm-b04a-ipl3-1.jpg` | 5: iNM-B04A-iPL3, iNM-B05A-iPL3, iNM-T04A-iPL3, iNM-T05A-iPL3, Innovation |
| `mhc-2412-77t1-1.jpg` | 5: MHC-2412-77T1, MHC-24HD-75T1, MMC-12MD-02T1, MMC-24MD-02T1, MX12 |
| `muc-06ht-15t3-1.webp` | 4: MUC-06HT-15T3, MUC-06ST-15T3, MUC-08AT-15T3, MXUTouch |
| `ctl-difm-05ky-1.jpg` | 3: CTL-DIFM-05KY, CTL-DIFM-08KY, Manual Counter |
| `dbl-08pl-50dp-1.jpg` | 3: DBL-08PL-50DP, DBL-24PL-15DP, Dry Bath |
| `i4-semen-1.jpg` | 3: i4 Semen, i4S-SEB4-iPL3, i4S-SET4-iPL3 |
| `minivid-usb-1.jpg` | 3: MiniVid USB, MVC-U5MP-EMTN, MVC-U6MP-USB3 |
| `dm-dual-mag-1.jpg` | 2: DM Dual Mag, DMM-S13N-7LL3 |
| `e8-combination-1.webp` | 2: E8 Combination, E8C-U8AT-CRT3 |
| `i4-lumin-1.jpg` | 2: i4 Lumin, i4S-EPT4-iPL3 |
| `z4m-bzm7-eml3-1.webp` | 2: Z4M-BZM7-EML3, Z4M-TZM7-EML3 |
| `z4m-bzm7-pa77-1.webp` | 2: Z4M-BZM7-PA77, Z4M-TZM7-PA77 |

### Needs owner decision

1. **Placeholder products** to replace with real catalog items or remove before launch: ProteoTech UltraProteome Analyzer X500, SepTech PG2000, SpinTech UltraSpin 24K, BioAmp QuantPlex 96, ChromPure Nexera UHPLC, BioPrep TotalExtract kit, BioPrep ProteaseBlock cocktail, MSAccess NanoSpray tips. Their photos are stock stand-ins.
2. **"Nexera" is Shimadzu's UHPLC product name.** The placeholder "ChromPure Nexera UHPLC System" should be renamed or removed.
3. **Brand label**: SCO, SMI and SSI are listed as "Cleatech" but are Shel Lab model families (SRI is already "ShelLab"). Cleatech's own site lists no incubators.
4. **SSI shaking incubators**: confirm the series is still available, and get a photo from Sheldon Manufacturing.
5. **Image rights**: confirm dealer use of LW Scientific and Shel Lab photos with each brand, and ask LW Scientific for a media kit. That would also replace the 95 files copied from another retailer and the ones under 1200 px.
6. **`public/images/IMAGE-SOURCES.md` is publicly reachable** at `/images/IMAGE-SOURCES.md` once deployed, because everything in `public/` is served. It names the retailer the older LW files came from. Move it to `docs/` if that should stay private.
7. **E8 family**: LW Scientific now shows a white housing. The older black-housing photos were replaced.

### After screenshots

`docs/photo-audit/after-products-1.jpg` and `after-products-2.jpg`.
