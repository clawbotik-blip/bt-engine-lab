# SKU audit

Inventory of every sellable unit before the new BT Engine Lab SKUs were assigned, taken on 2026-12-15 from `lib/products.ts`, `lib/products-lw-scientific.ts` and `lib/products-labnet.ts`.

A sellable unit is a product, a buyable model (each incubator model at 115V and at 230V), or a quote-only model.

Totals: 212 units. 164 held a real manufacturer part number in `sku`; 48 held a name or a family code.

| Brand | Units | Real part number | Not a part number |
|---|---|---|---|
| LW Scientific | 120 | 85 | 35 |
| Labnet | 43 | 33 | 10 |
| Cleatech | 34 | 32 | 2 |
| ShelLab | 15 | 14 | 1 |

How each value was judged:

- **LW Scientific:** a value in the pattern `XXX-XXXX-XXXX` (for example `ZCC-06AD-02T3`) is LW Scientific's part number. Anything else is the product or family name the source listing used (for example `ZipCombo`, `BioVID 4K`), so those units have no part number recorded. None was made up.
- **Labnet:** each model's value is the Labnet catalog number from the 2026 price list. The family page repeated its first model's number; the family itself is not a single part, so it gets no part number.
- **Cleatech / ShelLab incubators:** each model's value is the Shel Lab model code; the `-2` suffix marks the 230V unit. The series value (`SCO`, `SMI`, `SRI`) is a prefix, not a part.
- The SCO and SMI series are labelled "Cleatech" in the data although the model codes are Shel Lab's. The SKU brand code follows the label (CLT). Owner to confirm the brand.

Real part numbers were moved to a new `mpn` field before `sku` was replaced. The old-to-new mapping is in `docs/sku-map.csv`.

## Units

| Product (slug) | Unit | Value in `sku` before | Real part number? | Why |
|---|---|---|---|---|
| sco-co2-incubators | Product | `SCO` | No | Series prefix, not a part number |
| sco-co2-incubators | Model (buyable): SCO2W (Water Jacket, 1.8 cu.ft, 115V) | `SCO2W` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO2W-2 (Water Jacket, 1.8 cu.ft, 230V) | `SCO2W-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO5W (Water Jacket, 5 cu.ft, 115V) | `SCO5W` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO5W-2 (Water Jacket, 5 cu.ft, 230V) | `SCO5W-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO6WE (Water Jacket, 6 cu.ft, 115V) | `SCO6WE` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO6WE-2 (Water Jacket, 6 cu.ft, 230V) | `SCO6WE-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO5A (Air Jacket, 5 cu.ft, 115V) | `SCO5A` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO5A-2 (Air Jacket, 5 cu.ft, 230V) | `SCO5A-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO6AD (Air Jacket, 6 cu.ft, 115V) | `SCO6AD` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO6AD-2 (Air Jacket, 6 cu.ft, 230V) | `SCO6AD-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO10A (Air Jacket, 10 cu.ft, 115V) | `SCO10A` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO10A-2 (Air Jacket, 10 cu.ft, 230V) | `SCO10A-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO31 (Air Jacket, 31 cu.ft, 115V) | `SCO31` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO31-2 (Air Jacket, 31 cu.ft, 230V) | `SCO31-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO40 (Air Jacket, 40 cu.ft, 115V) | `SCO40` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO40-2 (Air Jacket, 40 cu.ft, 230V) | `SCO40-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO58 (Air Jacket, 58 cu.ft, 115V) | `SCO58` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sco-co2-incubators | Model (buyable): SCO58-2 (Air Jacket, 58 cu.ft, 230V) | `SCO58-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Product | `SMI` | No | Series prefix, not a part number |
| smi-microbiological-incubators | Model (buyable): SMI2 (Benchtop Single, 2 cu.ft, 115V) | `SMI2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI2-2 (Benchtop Single, 2 cu.ft, 230V) | `SMI2-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI6 (Benchtop Single, 6 cu.ft, 115V) | `SMI6` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI6-2 (Benchtop Single, 6 cu.ft, 230V) | `SMI6-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI7 (Benchtop Single, 7 cu.ft, 115V) | `SMI7` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI7-2 (Benchtop Single, 7 cu.ft, 230V) | `SMI7-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI12 (Dual-Stacked, 2×6 cu.ft, 115V) | `SMI12` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI12-2 (Dual-Stacked, 2×6 cu.ft, 230V) | `SMI12-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI11 (Side By Side, 11 cu.ft, 115V) | `SMI11` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI11-2 (Side By Side, 11 cu.ft, 230V) | `SMI11-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI31 (Large Capacity, 30.8 cu.ft, 115V) | `SMI31` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI31-2 (Large Capacity, 30.8 cu.ft, 230V) | `SMI31-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI39 (Large Capacity, 38.6 cu.ft, 115V) | `SMI39` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| smi-microbiological-incubators | Model (buyable): SMI39-2 (Large Capacity, 38.6 cu.ft, 230V) | `SMI39-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Product | `SRI` | No | Series prefix, not a part number |
| sri-refrigerated-incubators | Model (buyable): SRI3 (Standard (0 °C to +45 °C), 2.4 cu.ft, 115V) | `SRI3` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI3-2 (Standard (0 °C to +45 °C), 2.4 cu.ft, 230V) | `SRI3-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI3P (Peltier (+15 °C to +40 °C), 3 cu.ft, 115V) | `SRI3P` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI3P-2 (Peltier (+15 °C to +40 °C), 3 cu.ft, 230V) | `SRI3P-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI6P (Peltier (+15 °C to +40 °C), 6.5 cu.ft, 115V) | `SRI6P` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI6P-2 (Peltier (+15 °C to +40 °C), 6.5 cu.ft, 230V) | `SRI6P-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI20P (Peltier (+15 °C to +40 °C), 19.3 cu.ft, 115V) | `SRI20P` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI20P-2 (Peltier (+15 °C to +40 °C), 19.3 cu.ft, 230V) | `SRI20P-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI6PF (Drosophila (+15 °C to +40 °C), 6.5 cu.ft, 115V) | `SRI6PF` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI6PF-2 (Drosophila (+15 °C to +40 °C), 6.5 cu.ft, 230V) | `SRI6PF-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI20PF (Drosophila (+15 °C to +40 °C), 19.3 cu.ft, 115V) | `SRI20PF` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI20PF-2 (Drosophila (+15 °C to +40 °C), 19.3 cu.ft, 230V) | `SRI20PF-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI21D (Diurnal (0 °C to +45 °C), 20.3 cu.ft, 115V) | `SRI21D` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| sri-refrigerated-incubators | Model (buyable): SRI21D-2 (Diurnal (0 °C to +45 °C), 20.3 cu.ft, 230V) | `SRI21D-2` | Yes | Shel Lab model code (a -2 suffix marks 230V) |
| lw-scientific-biovid-4k | Product | `BioVID 4K` | No | Product or family name, not a part number |
| lw-scientific-biovid-hd-1080-plus | Product | `BioVID HD 1080+` | No | Product or family name, not a part number |
| lw-scientific-biovid-hd-1080-plus-monitor | Product | `BioVID HD 1080+ Monitor` | No | Product or family name, not a part number |
| lw-scientific-biovid-4k-monitor | Product | `BioVID-4K Monitor` | No | Product or family name, not a part number |
| lw-scientific-biovidkit | Product | `BioVIDKit` | No | Product or family name, not a part number |
| lw-scientific-blood-rocker | Product | `Blood Rocker` | No | Product or family name, not a part number |
| lw-scientific-bvp-scrn-1163 | Product | `BVP-SCRN-1163` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-cna-tach-dhh7 | Product | `CNA-TACH-DHH7` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-combo-v24t | Product | `Combo V24T` | No | Product or family name, not a part number |
| lw-scientific-cpl-fxdr-05s3 | Product | `CPL-FXDR-05S3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-cpl-fxdr-10s3 | Product | `CPL-FXDR-10S3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ctl-difd-08kp | Product | `CTL-DIFD-08KP` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ctl-difm-05ky | Product | `CTL-DIFM-05KY` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ctl-difm-08ky | Product | `CTL-DIFM-08KY` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ctl-hemm-gldr | Product | `CTL-HEMM-GLDR` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ctl-refm-br32 | Product | `CTL-REFM-BR32` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ctl-refm-prsg | Product | `CTL-REFM-PRSG` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-cytoprep | Product | `CytoPrep` | No | Product or family name, not a part number |
| lw-scientific-dbl-08pl-50dp | Product | `DBL-08PL-50DP` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-dbl-24pl-15dp | Product | `DBL-24PL-15DP` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-digital-rotator | Product | `Digital Rotator` | No | Product or family name, not a part number |
| lw-scientific-dm-dual-mag | Product | `DM Dual Mag` | No | Product or family name, not a part number |
| lw-scientific-dmm-s12n-pa77 | Product | `DMM-S12N-PA77` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-dmm-s13n-7ll3 | Product | `DMM-S13N-7LL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-dmm-s13n-pl77 | Product | `DMM-S13N-PL77` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-dry-bath | Product | `Dry Bath` | No | Product or family name, not a part number |
| lw-scientific-e8 | Product | `E8` | No | Product or family name, not a part number |
| lw-scientific-e8-combination | Product | `E8 Combination` | No | Product or family name, not a part number |
| lw-scientific-e8-portafuge | Product | `E8 Portafuge` | No | Product or family name, not a part number |
| lw-scientific-e8c-u8af-1503 | Product | `E8C-U8AF-1503` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-e8c-u8af-150p | Product | `E8C-U8AF-150P` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-e8c-u8af-cr03 | Product | `E8C-U8AF-CR03` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-e8c-u8at-15t3 | Product | `E8C-U8AT-15T3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-e8c-u8at-15tp | Product | `E8C-U8AT-15TP` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-e8c-u8at-crt3 | Product | `E8C-U8AT-CRT3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-e8c-u8av-1503 | Product | `E8C-U8AV-1503` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-e8c-u8av-150p | Product | `E8C-U8AV-150P` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-e8c-u8av-cr03 | Product | `E8C-U8AV-CR03` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-edm-mm3a-dal3 | Product | `EDM-MM3A-DAL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-edm-mm4a-dal3 | Product | `EDM-MM4A-DAL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-edm-tm3a-dal3 | Product | `EDM-TM3A-DAL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-edm-tm4a-dal3 | Product | `EDM-TM4A-DAL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-fwl-015l-d053 | Product | `FWL-015L-D053` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4-infinity | Product | `i4 Infinity` | No | Product or family name, not a part number |
| lw-scientific-i4-lumin | Product | `i4 Lumin` | No | Product or family name, not a part number |
| lw-scientific-i4-semen | Product | `i4 Semen` | No | Product or family name, not a part number |
| lw-scientific-i4m-bn4a-ipl3 | Product | `i4M-BN4A-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4m-bn4a-isl3 | Product | `i4M-BN4A-iSL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4m-tn4a-ipl3 | Product | `i4M-TN4A-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4m-tn4a-isl3 | Product | `i4M-TN4A-iSL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4s-epb4-ipl3 | Product | `i4S-EPB4-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4s-ept4-ipl3 | Product | `i4S-EPT4-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4s-seb4-ipl3 | Product | `i4S-SEB4-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4s-set4-ipl3 | Product | `i4S-SET4-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-i4s-t4bv-isl3 | Product | `i4S-T4BV-iSL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-icl-010l-d031 | Product | `iCL-010L-D031` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-icl-020l-d071 | Product | `iCL-020L-D071` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-icl-030l-d101 | Product | `iCL-030L-D101` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ill-flr7-1071 | Product | `iLL-FLR7-1071` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ill-leds-r603 | Product | `iLL-LEDS-R603` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-ill-ledv-r483 | Product | `iLL-LEDV-R483` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-inm-b04a-ipl3 | Product | `iNM-B04A-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-inm-b05a-ipl3 | Product | `iNM-B05A-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-inm-t04a-ipl3 | Product | `iNM-T04A-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-inm-t05a-ipl3 | Product | `iNM-T05A-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-inm-t4bv-ipl3 | Product | `iNM-T4BV-iPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-innovation | Product | `Innovation` | No | Product or family name, not a part number |
| lw-scientific-l1m-t04a-dph3 | Product | `L1M-T04A-DPH3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-m5c-08su-15t1 | Product | `M5C-08SU-15T1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-m5c-24au-15t1 | Product | `M5C-24AU-15T1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-m5c-bksu-15t1 | Product | `M5C-BKSU-15T1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-m5c-bksu-50t1 | Product | `M5C-BKSU-50T1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-manual-counter | Product | `Manual Counter` | No | Product or family name, not a part number |
| lw-scientific-megavid | Product | `MegaVID` | No | Product or family name, not a part number |
| lw-scientific-mhc-2412-77t1 | Product | `MHC-2412-77T1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-mhc-24hd-75t1 | Product | `MHC-24HD-75T1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-minivid-usb | Product | `MiniVid USB` | No | Product or family name, not a part number |
| lw-scientific-minivid-wifi | Product | `MiniVID WiFi` | No | Product or family name, not a part number |
| lw-scientific-mmc-12md-02t1 | Product | `MMC-12MD-02T1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-mmc-24md-02t1 | Product | `MMC-24MD-02T1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-muc-06ht-15t3 | Product | `MUC-06HT-15T3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-muc-06st-15t3 | Product | `MUC-06ST-15T3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-muc-08at-15t3 | Product | `MUC-08AT-15T3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-mvc-u5mp-emtn | Product | `MVC-U5MP-EMTN` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-mvc-u6mp-usb3 | Product | `MVC-U6MP-USB3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-mx12 | Product | `MX12` | No | Product or family name, not a part number |
| lw-scientific-mx5 | Product | `MX5` | No | Product or family name, not a part number |
| lw-scientific-mxl-tmv7-7pl1 | Product | `MXL-TMV7-7PL1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-mxl-tmv7-7rc1 | Product | `MXL-TMV7-7RC1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-mxutouch | Product | `MXUTouch` | No | Product or family name, not a part number |
| lw-scientific-r3m-bn4a-dal3 | Product | `R3M-BN4A-DAL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-r3m-bn4a-dalp | Product | `R3M-BN4A-DALP` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-r3m-bn4a-dpl3 | Product | `R3M-BN4A-DPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-r3m-dn4a-dal3 | Product | `R3M-DN4A-DAL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-r3m-mn4a-dal3 | Product | `R3M-MN4A-DAL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-r3m-tn4a-dal3 | Product | `R3M-TN4A-DAL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-r3m-tn4a-dalp | Product | `R3M-TN4A-DALP` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-r3m-tn4a-dpl3 | Product | `R3M-TN4A-DPL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-readywarm-station | Product | `ReadyWARM Station` | No | Product or family name, not a part number |
| lw-scientific-revelation-iii | Product | `Revelation III` | No | Product or family name, not a part number |
| lw-scientific-shl-ppf7-06f1 | Product | `SHL-PPF7-06F1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-slide-warmer | Product | `Slide Warmer` | No | Product or family name, not a part number |
| lw-scientific-student-pro | Product | `Student Pro` | No | Product or family name, not a part number |
| lw-scientific-turbomixer | Product | `TurboMixer` | No | Product or family name, not a part number |
| lw-scientific-usa-incubator | Product | `USA Incubator` | No | Product or family name, not a part number |
| lw-scientific-water-bath | Product | `Water Bath` | No | Product or family name, not a part number |
| lw-scientific-wbl-10lc-ssd1 | Product | `WBL-10LC-SSD1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-wbl-20lc-ssd1 | Product | `WBL-20LC-SSD1` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-z4-zoom | Product | `Z4 Zoom` | No | Product or family name, not a part number |
| lw-scientific-z4m-bzm7-7ll3 | Product | `Z4M-BZM7-7LL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-z4m-bzm7-eml3 | Product | `Z4M-BZM7-EML3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-z4m-bzm7-pa77 | Product | `Z4M-BZM7-PA77` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-z4m-tzm7-7ll3 | Product | `Z4M-TZM7-7LL3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-z4m-tzm7-eml3 | Product | `Z4M-TZM7-EML3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-z4m-tzm7-pa77 | Product | `Z4M-TZM7-PA77` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-zcc-06ad-02t3 | Product | `ZCC-06AD-02T3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-zcc-1206-77t3 | Product | `ZCC-1206-77T3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-zcc-12hd-40t3 | Product | `ZCC-12HD-40T3` | Yes | LW Scientific part number (XXX-XXXX-XXXX pattern) |
| lw-scientific-zipcombo | Product | `ZipCombo` | No | Product or family name, not a part number |
| lw-scientific-zip-iq-tt | Product | `Zip-IQ TT` | No | Product or family name, not a part number |
| labnet-spectrafuge-16m | Product | `C0160` | No | Family page; the value repeats its first model's catalog number |
| labnet-spectrafuge-16m | Model (quote-only): Spectrafuge 16M microcentrifuge, standard gray, 120V | `C0160` | Yes | Labnet catalog number from the 2026 price list |
| labnet-spectrafuge-16m | Model (quote-only): Spectrafuge 16M microcentrifuge, red, 120V | `C0160-R` | Yes | Labnet catalog number from the 2026 price list |
| labnet-spectrafuge-6c | Product | `C0060` | No | Family page; the value repeats its first model's catalog number |
| labnet-spectrafuge-6c | Model (quote-only): Spectrafuge 6C centrifuge with 6 x 10/15 mL rotor, 120V | `C0060` | Yes | Labnet catalog number from the 2026 price list |
| labnet-mini-microcentrifuge | Product | `C1601` | No | Family page; the value repeats its first model's catalog number |
| labnet-mini-microcentrifuge | Model (quote-only): Mini centrifuge, grey lid, 100-240V | `C1601-G` | Yes | Labnet catalog number from the 2026 price list |
| labnet-mini-microcentrifuge | Model (quote-only): Mini centrifuge, purple lid, 100-240V | `C1601-P` | Yes | Labnet catalog number from the 2026 price list |
| labnet-mini-microcentrifuge | Model (quote-only): Mini centrifuge, red lid, 100-240V | `C1601-R` | Yes | Labnet catalog number from the 2026 price list |
| labnet-multigene-optimax | Product | `TC9610` | No | Family page; the value repeats its first model's catalog number |
| labnet-multigene-optimax | Model (quote-only): MultiGene OptiMax with 96-well block, 120V | `TC9610` | Yes | Labnet catalog number from the 2026 price list |
| labnet-accuseal-plate-sealer | Product | `PS1000` | No | Family page; the value repeats its first model's catalog number |
| labnet-accuseal-plate-sealer | Model (quote-only): AccuSeal semi-automated plate sealer with adapters for standard and deep-well plates, 120V | `PS1000` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Product | `P3600L / P3608L / P3612L` | No | Family page; the value repeats its first model's catalog number |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel single-channel electronic pipettor, 0.5–10 µL | `P3600L-10` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel single-channel electronic pipettor, 2–20 µL | `P3600L-20` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel single-channel electronic pipettor, 20–200 µL | `P3600L-200` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel single-channel electronic pipettor, 100–1200 µL | `P3600L-1200` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel 8-channel electronic pipettor, 0.5–10 µL | `P3608L-10` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel 8-channel electronic pipettor, 2–20 µL | `P3608L-20` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel 8-channel electronic pipettor, 20–200 µL | `P3608L-200` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel 8-channel electronic pipettor, 100–1200 µL | `P3608L-1200` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel 12-channel electronic pipettor, 0.5–10 µL | `P3612L-10` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel 12-channel electronic pipettor, 2–20 µL | `P3612L-20` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel 12-channel electronic pipettor, 20–200 µL | `P3612L-200` | Yes | Labnet catalog number from the 2026 price list |
| labnet-excel-electronic-pipettors | Model (quote-only): Excel 12-channel electronic pipettor, 100–1200 µL | `P3612L-1200` | Yes | Labnet catalog number from the 2026 price list |
| labnet-fastpette-pro | Product | `P2004` | No | Family page; the value repeats its first model's catalog number |
| labnet-fastpette-pro | Model (quote-only): FastPette Pro with universal power supply, additional autoclavable 0.2 µm filter and wall hanger | `P2004` | Yes | Labnet catalog number from the 2026 price list |
| labnet-fastpette-v2 | Product | `P2000` | No | Family page; the value repeats its first model's catalog number |
| labnet-fastpette-v2 | Model (quote-only): FastPette V2 with universal power supply, wall hanger, bench stand and 0.2 µm PTFE filter | `P2000` | Yes | Labnet catalog number from the 2026 price list |
| labnet-biopette-a-pipettors | Product | `P3960` | No | Family page; the value repeats its first model's catalog number |
| labnet-biopette-a-pipettors | Model (quote-only): BioPette A single-channel pipettor, 0.5–10 µL | `P3960-10A` | Yes | Labnet catalog number from the 2026 price list |
| labnet-biopette-a-pipettors | Model (quote-only): BioPette A single-channel pipettor, 2–20 µL | `P3960-20A` | Yes | Labnet catalog number from the 2026 price list |
| labnet-biopette-a-pipettors | Model (quote-only): BioPette A single-channel pipettor, 10–100 µL | `P3960-100A` | Yes | Labnet catalog number from the 2026 price list |
| labnet-biopette-a-pipettors | Model (quote-only): BioPette A single-channel pipettor, 20–200 µL | `P3960-200A` | Yes | Labnet catalog number from the 2026 price list |
| labnet-biopette-a-pipettors | Model (quote-only): BioPette A single-channel pipettor, 100–1,000 µL | `P3960-1000A` | Yes | Labnet catalog number from the 2026 price list |
| labnet-biopette-a-pipettors | Model (quote-only): BioPette A single-channel pipettor, 1,000–5,000 µL | `P3960-5000A` | Yes | Labnet catalog number from the 2026 price list |
| labnet-biopette-a-pipettors | Model (quote-only): BioPette A single-channel pipettor, 1,000–10,000 µL | `P3960-10000A` | Yes | Labnet catalog number from the 2026 price list |
| labnet-labpette-fx-fixed-volume | Product | `P3900` | No | Family page; the value repeats its first model's catalog number |
| labnet-labpette-fx-fixed-volume | Model (quote-only): Labpette FX fixed-volume pipettor, 20 µL | `P3900-20` | Yes | Labnet catalog number from the 2026 price list |
| labnet-labpette-fx-fixed-volume | Model (quote-only): Labpette FX fixed-volume pipettor, 50 µL | `P3900-50` | Yes | Labnet catalog number from the 2026 price list |
| labnet-labpette-fx-fixed-volume | Model (quote-only): Labpette FX fixed-volume pipettor, 250 µL | `P3900-250` | Yes | Labnet catalog number from the 2026 price list |
| labnet-labpette-fx-fixed-volume | Model (quote-only): Labpette FX fixed-volume pipettor, 300 µL | `P3900-300` | Yes | Labnet catalog number from the 2026 price list |
