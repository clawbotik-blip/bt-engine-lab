import type { Product, ProductVariant, QuoteVariant } from "@/lib/products";

/**
 * Labnet catalog: 10 product families, 33 SKUs, imported 2026-12-15 from
 * data/labnet/labnet-products.json (see IMPORT-INSTRUCTIONS.md there).
 * Specifications are facts from Labnet's 2026 price lists.
 *
 * A model with a `price` (in cents) is sold online; the rest are quote-only.
 * The prices were approved by the owner on 2026-12-15 from Labnet's list
 * prices and distributor research: see docs/price-proposal.csv. Change a
 * price only with the owner's approval, then run `npm run stripe:sync`.
 *
 * `listPriceUsd` and `referencePriceUsd` are Labnet's published list prices,
 * kept for reference. They are never charged: checkout reads only `price`.
 *
 * Photos: one photo per family. The Spectrafuge 16M photo shows the gray
 * unit and the Mini Microcentrifuge photo the purple lid; the other colours
 * share it. The BioPette A photo also shows a multichannel model that is not
 * listed. Confirm the Labpette FX is still available before listing it.
 */

/** One model of a family. With a `price` (in cents) it can be bought; without, it is quote-only. */
export type LabnetModel = QuoteVariant & { price?: number };

type LabnetEntry = Required<
  Pick<
    Product,
    | "slug"
    | "name"
    | "sku"
    | "subcategory"
    | "subcategorySlug"
    | "shortDescription"
    | "description"
    | "applications"
    | "specifications"
    | "images"
    | "referencePriceUsd"
  >
> &
  Pick<Product, "priceCheckedAt"> & {
    /** Every model of the family, in catalog order. */
    lineup: LabnetModel[];
  };

const entries: LabnetEntry[] = [
  {
    slug: "labnet-spectrafuge-16m",
    name: "Labnet Spectrafuge 16M Microcentrifuge",
    sku: "BTE-LAB-CEN-0005",
    subcategory: "Centrifuges",
    subcategorySlug: "centrifuges",
    shortDescription: "High-speed compact microcentrifuge, 16,000 x g, 18-place rotor.",
    description:
      "A compact, quiet microcentrifuge built for routine DNA and microtube work. A brushless motor gives fast acceleration and braking, and ambient airflow through the chamber helps keep samples cool between runs.",
    applications: ["DNA/RNA preparation", "Microtube spin-downs", "Spin-column protocols"],
    specifications: {"Max RCF": "16,000 x g", "Rotor": "18-place microtube", "Motor": "Brushless, maintenance-free", "Power": "120 V"},
    images: ["/images/products/labnet/labnet-spectrafuge-16m.jpg"],
    referencePriceUsd: 1499.79,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-CEN-0006", mpn: "C0160", description: "Spectrafuge 16M microcentrifuge, standard gray, 120V", listPriceUsd: 1499.79, price: 149979 },
      { sku: "BTE-LAB-CEN-0007", mpn: "C0160-R", description: "Spectrafuge 16M microcentrifuge, red, 120V", listPriceUsd: 1499.79 },
    ],
  },
  {
    slug: "labnet-spectrafuge-6c",
    name: "Labnet Spectrafuge 6C Centrifuge",
    sku: "BTE-LAB-CEN-0008",
    subcategory: "Centrifuges",
    subcategorySlug: "centrifuges",
    shortDescription: "Compact fixed-angle centrifuge for 6 x 15 mL tubes; PRP/PPP preparation.",
    description:
      "A small-footprint clinical and research centrifuge suited to preparing platelet-rich and platelet-poor plasma. Variable speed and large digital time/speed displays make it flexible across protocols, and it can run in a cold room.",
    applications: ["PRP / PPP preparation", "Blood-draw tube separation", "General conical-tube spins"],
    specifications: {"Rotor": "Fixed angle, 6 x 10/15 mL conical", "Max tube height": "120 mm", "Adapters": "Most common blood-draw tubes", "Speed": "Variable", "Cold room": "Compatible", "Power": "120 V"},
    images: ["/images/products/labnet/labnet-spectrafuge-6c.jpg"],
    referencePriceUsd: 1214.28,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-CEN-0009", mpn: "C0060", description: "Spectrafuge 6C centrifuge with 6 x 10/15 mL rotor, 120V", listPriceUsd: 1214.28, price: 121428 },
    ],
  },
  {
    slug: "labnet-mini-microcentrifuge",
    name: "Labnet Mini Microcentrifuge",
    sku: "BTE-LAB-CEN-0001",
    subcategory: "Centrifuges",
    subcategorySlug: "centrifuges",
    shortDescription: "Personal mini centrifuge, 6,000 rpm, 8-place and PCR-strip rotors.",
    description:
      "An easy bench-side mini centrifuge for quick spin-downs. Rotors swap without tools, and the electronic brake shortens wait time between runs. Available with grey, purple or red lids.",
    applications: ["Quick spin-downs", "PCR strip collection", "Micro-filtration"],
    specifications: {"Speed": "6,000 rpm", "Rotors": "8-place microtube + 4-place PCR strip", "Rotor change": "Quick-release, tool-free", "Brake": "Electronic", "Power": "100–240 V"},
    images: ["/images/products/labnet/labnet-mini-microcentrifuge.jpg"],
    referencePriceUsd: 230.41,
    lineup: [
      { sku: "BTE-LAB-CEN-0002", mpn: "C1601-G", description: "Mini centrifuge, grey lid, 100-240V", listPriceUsd: 230.41 },
      { sku: "BTE-LAB-CEN-0003", mpn: "C1601-P", description: "Mini centrifuge, purple lid, 100-240V", listPriceUsd: 230.41 },
      { sku: "BTE-LAB-CEN-0004", mpn: "C1601-R", description: "Mini centrifuge, red lid, 100-240V", listPriceUsd: 230.41 },
    ],
  },
  {
    slug: "labnet-multigene-optimax",
    name: "Labnet MultiGene OptiMax Thermal Cycler",
    sku: "BTE-LAB-PCR-0001",
    subcategory: "Thermal Cyclers",
    subcategorySlug: "thermal-cyclers",
    shortDescription: "96-well thermal cycler with FlexTemp programming.",
    description:
      "A full-featured 96-well PCR thermal cycler with fast ramping and built-in protocols for 2-step PCR, temperature optimization, touchdown and time-increment cycling.",
    applications: ["PCR", "Assay optimization", "Touchdown PCR"],
    specifications: {"Format": "96-well block", "Ramp rate": "5 °C/s heating, 3.5 °C/s cooling", "Programming": "FlexTemp; 2-step, optimization, touchdown, time increment", "Power": "120 V"},
    images: ["/images/products/labnet/labnet-multigene-optimax.jpg"],
    referencePriceUsd: 4118.0,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-PCR-0002", mpn: "TC9610", description: "MultiGene OptiMax with 96-well block, 120V", listPriceUsd: 4118.0, price: 411800 },
    ],
  },
  {
    slug: "labnet-accuseal-plate-sealer",
    name: "Labnet AccuSeal Semi-Automated Plate Sealer",
    sku: "BTE-LAB-SEL-0001",
    subcategory: "Plate Sealers",
    subcategorySlug: "plate-sealers",
    shortDescription: "Heat sealer for PCR, assay and storage plates, standard to deep-well.",
    description:
      "A semi-automated heat sealer that delivers consistent seals through controlled temperature, time and pressure. Adapters cover standard-height and deep-well plates.",
    applications: ["PCR plate sealing", "Assay plates", "Sample storage plates"],
    specifications: {"Sealing temperature": "100–190 °C, adjustable", "Plate types": "Standard and deep-well (adapters included)", "Operation": "Semi-automated", "Power": "120 V"},
    images: ["/images/products/labnet/labnet-accuseal-plate-sealer.jpg"],
    referencePriceUsd: 4800.0,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-SEL-0002", mpn: "PS1000", description: "AccuSeal semi-automated plate sealer with adapters for standard and deep-well plates, 120V", listPriceUsd: 4800.0, price: 480000 },
    ],
  },
  {
    slug: "labnet-excel-electronic-pipettors",
    name: "Labnet Excel Electronic Pipettors",
    sku: "BTE-LAB-PIP-0009",
    subcategory: "Liquid Handling",
    subcategorySlug: "liquid-handling",
    shortDescription: "Electronic pipettors, single, 8- and 12-channel, 0.5 µL to 1.2 mL.",
    description:
      "Motor-driven electronic pipettors with a large LCD and simple menu, designed to reduce hand strain during long pipetting runs. Each unit ships factory-calibrated.",
    applications: ["Routine liquid handling", "Plate filling (multichannel)", "Serial dilutions"],
    specifications: {"Channels": "1, 8 or 12", "Volume ranges": "0.5–10, 2–20, 20–200, 100–1200 µL", "Calibration": "Factory calibrated to ISO 8655", "Drive": "Stepping motor", "Display": "Large LCD"},
    images: ["/images/products/labnet/labnet-excel-electronic-pipettors.jpg", "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg"],
    referencePriceUsd: 406.2,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-PIP-0010", mpn: "P3600L-10", description: "Excel single-channel electronic pipettor, 0.5–10 µL", listPriceUsd: 406.2, image: "/images/products/labnet/labnet-excel-electronic-pipettors.jpg", price: 40620 },
      { sku: "BTE-LAB-PIP-0011", mpn: "P3600L-20", description: "Excel single-channel electronic pipettor, 2–20 µL", listPriceUsd: 406.2, image: "/images/products/labnet/labnet-excel-electronic-pipettors.jpg", price: 40620 },
      { sku: "BTE-LAB-PIP-0012", mpn: "P3600L-200", description: "Excel single-channel electronic pipettor, 20–200 µL", listPriceUsd: 406.2, image: "/images/products/labnet/labnet-excel-electronic-pipettors.jpg", price: 40620 },
      { sku: "BTE-LAB-PIP-0013", mpn: "P3600L-1200", description: "Excel single-channel electronic pipettor, 100–1200 µL", listPriceUsd: 406.2, image: "/images/products/labnet/labnet-excel-electronic-pipettors.jpg", price: 40620 },
      { sku: "BTE-LAB-PIP-0014", mpn: "P3608L-10", description: "Excel 8-channel electronic pipettor, 0.5–10 µL", listPriceUsd: 829.44, image: "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg", price: 82944 },
      { sku: "BTE-LAB-PIP-0015", mpn: "P3608L-20", description: "Excel 8-channel electronic pipettor, 2–20 µL", listPriceUsd: 829.44, image: "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg", price: 82944 },
      { sku: "BTE-LAB-PIP-0016", mpn: "P3608L-200", description: "Excel 8-channel electronic pipettor, 20–200 µL", listPriceUsd: 829.44, image: "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg", price: 82944 },
      { sku: "BTE-LAB-PIP-0017", mpn: "P3608L-1200", description: "Excel 8-channel electronic pipettor, 100–1200 µL", listPriceUsd: 940.27, image: "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg", price: 94027 },
      { sku: "BTE-LAB-PIP-0018", mpn: "P3612L-10", description: "Excel 12-channel electronic pipettor, 0.5–10 µL", listPriceUsd: 968.18, image: "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg", price: 96818 },
      { sku: "BTE-LAB-PIP-0019", mpn: "P3612L-20", description: "Excel 12-channel electronic pipettor, 2–20 µL", listPriceUsd: 968.18, image: "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg", price: 96818 },
      { sku: "BTE-LAB-PIP-0020", mpn: "P3612L-200", description: "Excel 12-channel electronic pipettor, 20–200 µL", listPriceUsd: 968.18, image: "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg", price: 96818 },
      { sku: "BTE-LAB-PIP-0021", mpn: "P3612L-1200", description: "Excel 12-channel electronic pipettor, 100–1200 µL", listPriceUsd: 1106.31, image: "/images/products/labnet/labnet-excel-electronic-pipettors-2.jpg", price: 110631 },
    ],
  },
  {
    slug: "labnet-fastpette-pro",
    name: "Labnet FastPette Pro Pipet Controller",
    sku: "BTE-LAB-PIP-0022",
    subcategory: "Liquid Handling",
    subcategorySlug: "liquid-handling",
    shortDescription: "Cordless pipet controller with LCD for 0.5–100 mL serological pipets.",
    description:
      "A lightweight motorized pipet controller with finger-trigger speed control, selectable modes and an LCD showing speed, mode and battery status. Dispenses by gravity or blow-out.",
    applications: ["Serological pipetting", "Media and buffer transfer", "Cell culture"],
    specifications: {"Pipet range": "0.5–100 mL glass or plastic", "Display": "LCD (speed, mode, battery)", "Battery": "Li-ion", "Included": "Universal power supply (US/EU/UK/AU plugs), spare 0.2 µm filter, wall hanger"},
    images: ["/images/products/labnet/labnet-fastpette-pro.jpg"],
    referencePriceUsd: 449.12,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-PIP-0023", mpn: "P2004", description: "FastPette Pro with universal power supply, additional autoclavable 0.2 µm filter and wall hanger", listPriceUsd: 449.12, price: 44912 },
    ],
  },
  {
    slug: "labnet-fastpette-v2",
    name: "Labnet FastPette V2 Pipet Controller",
    sku: "BTE-LAB-PIP-0024",
    subcategory: "Liquid Handling",
    subcategorySlug: "liquid-handling",
    shortDescription: "Battery-powered pipet controller, up to 8 hours cordless.",
    description:
      "An economical cordless pipet controller with smooth finger triggers and an autoclavable pipet holder.",
    applications: ["Serological pipetting", "Cell culture", "Teaching labs"],
    specifications: {"Pipet range": "0.5–100 mL", "Runtime": "Up to 8 hours cordless", "Holder": "Autoclavable", "Included": "Universal power supply, wall hanger, bench stand, 0.2 µm PTFE filter"},
    images: ["/images/products/labnet/labnet-fastpette-v2.jpg"],
    referencePriceUsd: 358.06,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-PIP-0025", mpn: "P2000", description: "FastPette V2 with universal power supply, wall hanger, bench stand and 0.2 µm PTFE filter", listPriceUsd: 358.06, price: 35806 },
    ],
  },
  {
    slug: "labnet-biopette-a-pipettors",
    name: "Labnet BioPette A Pipettors",
    sku: "BTE-LAB-PIP-0001",
    subcategory: "Liquid Handling",
    subcategorySlug: "liquid-handling",
    shortDescription: "Manual adjustable-volume pipettors, 0.5 µL to 10 mL.",
    description:
      "Manual pipettors with a smooth, low-force plunger. Fully autoclavable and UV resistant, and compatible with common brands of tips.",
    applications: ["General liquid handling", "Molecular biology", "Teaching labs"],
    specifications: {"Type": "Manual, adjustable volume (single-channel listed)", "Volume ranges": "0.5 µL – 10 mL", "Calibration": "ISO 8655", "Sterilization": "Fully autoclavable, UV resistant", "Tips": "Universal fit"},
    images: ["/images/products/labnet/labnet-biopette-a-pipettors.jpg"],
    referencePriceUsd: 241.01,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-PIP-0002", mpn: "P3960-10A", description: "BioPette A single-channel pipettor, 0.5–10 µL", listPriceUsd: 241.01 },
      { sku: "BTE-LAB-PIP-0003", mpn: "P3960-20A", description: "BioPette A single-channel pipettor, 2–20 µL", listPriceUsd: 241.01, price: 24101 },
      { sku: "BTE-LAB-PIP-0004", mpn: "P3960-100A", description: "BioPette A single-channel pipettor, 10–100 µL", listPriceUsd: 241.01, price: 24101 },
      { sku: "BTE-LAB-PIP-0005", mpn: "P3960-200A", description: "BioPette A single-channel pipettor, 20–200 µL", listPriceUsd: 241.01, price: 24101 },
      { sku: "BTE-LAB-PIP-0006", mpn: "P3960-1000A", description: "BioPette A single-channel pipettor, 100–1,000 µL", listPriceUsd: 241.01 },
      { sku: "BTE-LAB-PIP-0007", mpn: "P3960-5000A", description: "BioPette A single-channel pipettor, 1,000–5,000 µL", listPriceUsd: 277.36, price: 27736 },
      { sku: "BTE-LAB-PIP-0008", mpn: "P3960-10000A", description: "BioPette A single-channel pipettor, 1,000–10,000 µL", listPriceUsd: 277.36, price: 27736 },
    ],
  },
  {
    slug: "labnet-labpette-fx-fixed-volume",
    name: "Labnet Labpette FX Fixed-Volume Pipettors",
    sku: "BTE-LAB-PIP-0026",
    subcategory: "Liquid Handling",
    subcategorySlug: "liquid-handling",
    shortDescription: "Autoclavable fixed-volume pipettors for repeated volumes.",
    description:
      "Fixed-volume pipettors for protocols that use the same volume over and over. Twist-eject tip removal and an ergonomic grip keep hand strain low.",
    applications: ["Repetitive fixed-volume steps", "QC labs", "Teaching labs"],
    specifications: {"Type": "Fixed volume", "Volumes (priced)": "20, 50, 250, 300 µL", "Range offered": "17 fixed volumes, 2–1,000 µL", "Calibration": "ISO 8655", "Sterilization": "Autoclavable", "Tip ejection": "Twist-eject"},
    images: ["/images/products/labnet/labnet-labpette-fx-fixed-volume.jpg"],
    referencePriceUsd: 117.55,
    priceCheckedAt: "2026-12-15",
    lineup: [
      { sku: "BTE-LAB-PIP-0027", mpn: "P3900-20", description: "Labpette FX fixed-volume pipettor, 20 µL", listPriceUsd: 117.55, price: 11755 },
      { sku: "BTE-LAB-PIP-0028", mpn: "P3900-50", description: "Labpette FX fixed-volume pipettor, 50 µL", listPriceUsd: 118.72 },
      { sku: "BTE-LAB-PIP-0029", mpn: "P3900-250", description: "Labpette FX fixed-volume pipettor, 250 µL", listPriceUsd: 118.72 },
      { sku: "BTE-LAB-PIP-0030", mpn: "P3900-300", description: "Labpette FX fixed-volume pipettor, 300 µL", listPriceUsd: 118.72 },
    ],
  },
];

/** Every model of each family, buyable or not, by product slug. */
export const labnetLineups: Record<string, LabnetModel[]> = Object.fromEntries(
  entries.map((entry) => [entry.slug, entry.lineup]),
);

export const labnetProducts: Product[] = entries.map(({ lineup, ...entry }) => {
  // A model's place in the lineup travels with it, so its SKU does not change
  // when it gains a price and moves from quote-only to buyable.
  const placed = lineup.map((model, position) => ({ ...model, position }));
  const variants: ProductVariant[] = placed.flatMap(({ sku, mpn, description, price, position }) =>
    price === undefined ? [] : [{ sku, mpn, label: description, price, position }],
  );
  const quoteVariants: QuoteVariant[] = placed.flatMap(({ price, ...model }) => (price === undefined ? [model] : []));
  return {
    ...entry,
    ...(variants.length > 0 ? { variants } : {}),
    ...(quoteVariants.length > 0 ? { quoteVariants } : {}),
    id: entry.slug,
    brand: "Labnet",
    category: "Lab Equipment",
    categorySlug: "lab-equipment",
    imageUrl: entry.images[0],
    featured: false,
    // A family with at least one priced model can be bought or quoted.
    purchaseMode: variants.length > 0 ? "both" : "quote",
    goodsType: "equipment",
    shippingClass: "parcel",
    inStock: true,
    currency: "usd",
  };
});
