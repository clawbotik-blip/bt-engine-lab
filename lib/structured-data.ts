import type { Product } from "@/lib/products";
import { purchasablesFor } from "@/lib/purchasable";

const SELLER = { "@type": "Organization", name: "BT Engine Lab LLC" } as const;

const dollars = (cents: number) => (cents / 100).toFixed(2);

/**
 * The schema.org offer for a product page. Only prices a customer can actually
 * pay are published: a quote-only product states no price, and reference or
 * list prices are never included.
 */
export function productOffer(product: Product) {
  const prices = purchasablesFor(product).map((item) => item.price);
  const common = {
    priceCurrency: "USD",
    availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    seller: SELLER,
  };
  if (prices.length === 0) return { "@type": "Offer", ...common };
  if (prices.length === 1) return { "@type": "Offer", price: dollars(prices[0]), ...common };
  return {
    "@type": "AggregateOffer",
    lowPrice: dollars(Math.min(...prices)),
    highPrice: dollars(Math.max(...prices)),
    offerCount: prices.length,
    ...common,
  };
}
