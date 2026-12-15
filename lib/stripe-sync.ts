import type { Purchasable } from "@/lib/purchasable";

/** What Stripe already holds for one SKU. */
export interface ExistingStripeProduct {
  sku: string;
  productId: string;
  activePrices: { id: string; unit_amount: number | null }[];
}

export interface SyncPlan {
  /** Catalog items with no Stripe product yet. */
  createProducts: Purchasable[];
  /** SKUs that need a new price (new product, or the amount changed). */
  createPrices: { sku: string; amount: number }[];
  /** Active Stripe prices to archive. Stripe prices cannot be edited, only replaced. */
  archivePrices: string[];
  /** SKUs whose current Stripe price already matches the catalog. */
  keep: Record<string, { priceId: string; amount: number }>;
}

export type PriceMap = Record<string, { priceId: string; amount: number }>;

/** The shape of lib/stripe-prices.json, written by the sync script. */
export interface StripePricesFile {
  /** Whether the ids were created with a live key. Test and live ids are not interchangeable. */
  livemode: boolean;
  prices: PriceMap;
}

/**
 * The synced prices usable with the current Stripe key. Price ids made in test
 * mode do not exist in live mode (and the reverse), so a file from the other
 * mode is ignored and checkout falls back to catalog prices.
 */
export function pricesForMode(file: unknown, livemode: boolean): PriceMap {
  if (typeof file !== "object" || file === null) return {};
  const { livemode: fileMode, prices } = file as Partial<StripePricesFile>;
  if (fileMode !== livemode || typeof prices !== "object" || prices === null) return {};
  return prices;
}

/**
 * Works out what the sync script has to do, without touching Stripe.
 * Products whose SKU has left the catalog are left alone on purpose: past
 * orders and invoices still refer to them.
 */
export function planSync(catalog: Purchasable[], existing: ExistingStripeProduct[]): SyncPlan {
  const bySku = new Map(existing.map((e) => [e.sku, e]));
  const plan: SyncPlan = { createProducts: [], createPrices: [], archivePrices: [], keep: {} };

  for (const item of catalog) {
    const current = bySku.get(item.sku);
    if (!current) {
      plan.createProducts.push(item);
      plan.createPrices.push({ sku: item.sku, amount: item.price });
      continue;
    }

    const match = current.activePrices.find((p) => p.unit_amount === item.price);
    if (match) plan.keep[item.sku] = { priceId: match.id, amount: item.price };
    else plan.createPrices.push({ sku: item.sku, amount: item.price });

    for (const price of current.activePrices) {
      if (price.id !== match?.id) plan.archivePrices.push(price.id);
    }
  }

  return plan;
}
