import type { Product } from "@/lib/products";

/**
 * BT Engine Lab SKUs: BTE-<BRAND>-<TYPE>-<NNNN>, e.g. BTE-LWS-CEN-0007.
 * The numbers are assigned by scripts/generate-skus.ts, which writes them into
 * the product data files. This module only works them out; it changes nothing.
 */
export const SKU_FORMAT = /^BTE-[A-Z]{3}-[A-Z]{3}-\d{4}$/;

const BRAND_CODES: Record<string, string> = {
  "LW Scientific": "LWS",
  Labnet: "LAB",
  Cleatech: "CLT",
  ShelLab: "SHL",
};

const TYPE_CODES: Record<string, string> = {
  centrifuges: "CEN",
  microscopes: "MIC",
  "microscope-cameras": "CAM",
  "microscope-illumination": "ILL",
  "cell-counters": "CNT",
  incubators: "INC",
  "dry-baths": "DRY",
  "water-baths": "BTH",
  refractometers: "REF",
  "shakers-and-rockers": "SHK",
  "slide-preparation": "SLD",
  "slide-warmers": "WRM",
  tachometers: "TAC",
  "tube-rotators": "ROT",
  "vortex-mixers": "MIX",
  "liquid-handling": "PIP",
  "plate-sealers": "SEL",
  "thermal-cyclers": "PCR",
};

export type SkuUnitKind = "product" | "variant" | "quoteVariant";

/** One sellable unit: a product, one of its buyable models, or one of its quote-only models. */
export interface SkuUnit {
  slug: string;
  kind: SkuUnitKind;
  /** Position within the product's `variants` or `quoteVariants`; 0 for the product itself. */
  index: number;
  /** What the unit is, for the mapping file. Empty for the product itself. */
  label: string;
  brandCode: string;
  typeCode: string;
  /** The SKU the data holds now. */
  sku: string;
  mpn?: string;
}

/** Identifies a unit by product and place, not by whether it is buyable yet. */
export function unitKey(unit: Pick<SkuUnit, "slug" | "kind" | "index">): string {
  return `${unit.slug}#${unit.kind === "product" ? "product" : "model"}#${unit.index}`;
}

function brandCode(product: Product): string {
  const code = BRAND_CODES[product.brand];
  if (!code) throw new Error(`No SKU brand code for brand "${product.brand}" (${product.slug}). Add one to lib/sku.ts.`);
  return code;
}

function typeCode(product: Product): string {
  // The incubator series carry a models table and no product type.
  const code = product.subcategorySlug ? TYPE_CODES[product.subcategorySlug] : product.models ? "INC" : undefined;
  if (!code) {
    throw new Error(`No SKU type code for "${product.subcategorySlug ?? "no product type"}" (${product.slug}). Add one to lib/sku.ts.`);
  }
  return code;
}

/**
 * Every sellable unit, in catalog order: each product, then its models in the
 * order of its model list. A model keeps its place whether it is buyable
 * (`variants`) or quote-only (`quoteVariants`).
 */
export function catalogUnits(products: Product[]): SkuUnit[] {
  return products.flatMap((product) => {
    const base = { slug: product.slug, brandCode: brandCode(product), typeCode: typeCode(product) };
    const variants = product.variants ?? [];
    const models = [
      ...variants.map((v, i) => ({
        ...base,
        kind: "variant" as const,
        index: v.position ?? i,
        label: v.label,
        sku: v.sku,
        mpn: v.mpn,
      })),
      ...(product.quoteVariants ?? []).map((v, i) => ({
        ...base,
        kind: "quoteVariant" as const,
        index: v.position ?? variants.length + i,
        label: v.description,
        sku: v.sku,
        mpn: v.mpn,
      })),
    ].sort((a, b) => a.index - b.index);
    return [{ ...base, kind: "product" as const, index: 0, label: "", sku: product.sku, mpn: product.mpn }, ...models];
  });
}

const isModel = (unit: SkuUnit) => (unit.kind === "product" ? 0 : 1);

/**
 * The SKU for every unit, keyed by `unitKey`. Numbers count up within each
 * brand and type, in slug order and then model order, so the result depends
 * only on which units exist and never on the SKUs they hold now.
 */
export function assignSkus(units: SkuUnit[]): Map<string, string> {
  const sorted = [...units].sort(
    (a, b) =>
      a.brandCode.localeCompare(b.brandCode) ||
      a.typeCode.localeCompare(b.typeCode) ||
      (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0) ||
      isModel(a) - isModel(b) ||
      a.index - b.index,
  );

  const counters = new Map<string, number>();
  const assigned = new Map<string, string>();
  const seen = new Set<string>();
  for (const unit of sorted) {
    const prefix = `BTE-${unit.brandCode}-${unit.typeCode}`;
    const next = (counters.get(prefix) ?? 0) + 1;
    counters.set(prefix, next);
    if (next > 9999) throw new Error(`More than 9999 units under ${prefix}.`);
    const sku = `${prefix}-${String(next).padStart(4, "0")}`;
    const key = unitKey(unit);
    if (seen.has(sku) || assigned.has(key)) throw new Error(`Duplicate SKU or unit: ${sku} (${key}).`);
    seen.add(sku);
    assigned.set(key, sku);
  }
  return assigned;
}
