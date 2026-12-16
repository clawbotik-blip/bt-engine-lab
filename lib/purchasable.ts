import { products, type Product, type QuoteVariant, type ShippingClass } from "@/lib/products";
import { SHOW_LW_REFERENCE_PRICES } from "@/lib/products-lw-scientific";

/**
 * One thing a buyer can put in the cart. This is the only source of truth for
 * what may be bought and at what price: the cart UI and the checkout API both
 * read it, and neither accepts a price from anywhere else.
 */
export interface Purchasable {
  productId: string;
  productSlug: string;
  sku: string;
  /** Manufacturer part number, when known. For display only. */
  mpn?: string;
  name: string;
  /** Price in cents. */
  price: number;
  currency: "usd";
  shippingClass: ShippingClass;
  /** Shipping charged for each unit, in cents, when the item has its own rate. */
  shippingCents?: number;
}

function isValidPrice(price: number | undefined): price is number {
  return typeof price === "number" && Number.isInteger(price) && price > 0;
}

/**
 * The name a variant is sold under: in the cart, at checkout and in order emails.
 * Kept short without losing what identifies the item:
 *  - "SMI Series — Microbiological Incubators" + "SMI2 (Benchtop Single, 2 cu.ft, 115V)"
 *    gives "SMI2 Microbiological Incubator (Benchtop Single, 2 cu.ft, 115V)";
 *  - a label that repeats the model, "Spectrafuge 16M microcentrifuge, gray, 120V" under
 *    "Labnet Spectrafuge 16M Microcentrifuge", gives "Labnet Spectrafuge 16M microcentrifuge, gray, 120V";
 *  - anything else keeps "<product> — <label>".
 */
export function variantItemName(productName: string, label: string): string {
  const series = productName.match(/^\S+ Series — (.+)$/);
  const model = label.match(/^(\S+) (\(.+\))$/);
  if (series && model) {
    const kind = series[1].replace(/s$/, "");
    return `${model[1]} ${kind} ${model[2]}`;
  }

  const firstWord = label.split(" ")[0];
  const at = productName.toLowerCase().indexOf(` ${firstWord.toLowerCase()}`);
  if (firstWord.length > 2 && at > 0) return `${productName.slice(0, at)} ${label}`;

  return `${productName} — ${label}`;
}

/** The purchasable items a product yields; empty when it cannot be bought online. */
export function purchasablesFor(product: Product): Purchasable[] {
  if (product.purchaseMode === "quote" || !product.inStock) return [];

  const base = {
    productId: product.id,
    productSlug: product.slug,
    currency: product.currency,
    shippingClass: product.shippingClass,
    ...(product.shippingCents !== undefined ? { shippingCents: product.shippingCents } : {}),
  };

  if (product.variants && product.variants.length > 0) {
    return product.variants
      .filter((v) => isValidPrice(v.price))
      .map((v) => ({ ...base, sku: v.sku, mpn: v.mpn, name: variantItemName(product.name, v.label), price: v.price }));
  }

  if (isValidPrice(product.price)) {
    return [{ ...base, sku: product.sku, mpn: product.mpn, name: product.name, price: product.price }];
  }

  return [];
}

const bySku = new Map<string, Purchasable>();
for (const product of products) {
  for (const item of purchasablesFor(product)) {
    // First definition wins; a duplicate SKU would make the price ambiguous.
    if (!bySku.has(item.sku)) bySku.set(item.sku, item);
  }
}

export function getPurchasable(sku: string): Purchasable | undefined {
  return bySku.get(sku);
}

export function listPurchasable(): Purchasable[] {
  return [...bySku.values()];
}

export function isBuyable(product: Product): boolean {
  return purchasablesFor(product).length > 0;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

/** Price label for listings: a price, "From <lowest>" for models, or "Quote only". */
export function displayPrice(product: Product): string {
  const items = purchasablesFor(product);
  if (items.length === 0) return "Quote only";
  const lowest = Math.min(...items.map((i) => i.price));
  return items.length > 1 ? `From ${formatCents(lowest)}` : formatCents(lowest);
}

/**
 * "From $X (reference price)" for a quote-only product that carries another
 * seller's price, or null. Shown only while SHOW_LW_REFERENCE_PRICES is on.
 * It is a label and nothing else: the cart and checkout never read it.
 */
export function referencePriceLabel(product: Product, show: boolean = SHOW_LW_REFERENCE_PRICES): string | null {
  if (!show || isBuyable(product)) return null;
  const dollars = product.referencePriceUsd;
  if (typeof dollars !== "number" || !Number.isFinite(dollars) || dollars <= 0) return null;
  return `From ${usd.format(dollars)} (reference price)`;
}

/**
 * A quote-only model's list price as text, or null while reference prices are
 * hidden. Same switch as `referencePriceLabel`; never read by the cart.
 */
export function listPriceLabel(variant: QuoteVariant, show: boolean = SHOW_LW_REFERENCE_PRICES): string | null {
  if (!show || !Number.isFinite(variant.listPriceUsd) || variant.listPriceUsd <= 0) return null;
  return usd.format(variant.listPriceUsd);
}
