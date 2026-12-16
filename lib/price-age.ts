import type { Product } from "@/lib/products";
import { isBuyable } from "@/lib/purchasable";

export interface StalePrice {
  slug: string;
  /** The recorded check date, or null when the product has none. */
  checkedAt: string | null;
  ageDays: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Buyable products whose price check is older than `maxAgeDays`, or missing or
 * unreadable. Quote-only products are skipped: nothing is charged for them.
 */
export function stalePrices(products: Product[], today: Date, maxAgeDays: number): StalePrice[] {
  return products.filter(isBuyable).flatMap((product): StalePrice[] => {
    const checkedAt = product.priceCheckedAt ?? null;
    const time = checkedAt && /^\d{4}-\d{2}-\d{2}$/.test(checkedAt) ? Date.parse(`${checkedAt}T00:00:00Z`) : NaN;
    if (Number.isNaN(time)) return [{ slug: product.slug, checkedAt, ageDays: null }];
    const ageDays = Math.floor((today.getTime() - time) / DAY_MS);
    return ageDays > maxAgeDays ? [{ slug: product.slug, checkedAt, ageDays }] : [];
  });
}
