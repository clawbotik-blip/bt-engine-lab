import { describe, expect, it } from "vitest";
import { products } from "@/lib/products";
import { productOffer } from "@/lib/structured-data";

const bySlug = (slug: string) => products.find((p) => p.slug === slug)!;
const seller = { "@type": "Organization", name: "BT Engine Lab LLC" };

describe("productOffer (schema.org data on product pages)", () => {
  it("gives the exact price for a product sold at one price", () => {
    expect(productOffer(bySlug("lw-scientific-biovid-4k"))).toEqual({
      "@type": "Offer",
      price: "1750.00",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      seller,
    });
  });

  it("gives the price range for a product with several buyable models", () => {
    expect(productOffer(bySlug("labnet-excel-electronic-pipettors"))).toEqual({
      "@type": "AggregateOffer",
      lowPrice: "406.20",
      highPrice: "1106.31",
      offerCount: 12,
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      seller,
    });
  });

  it("states no price for a quote-only product", () => {
    const offer = productOffer(bySlug("labnet-mini-microcentrifuge"));
    expect(offer).toEqual({ "@type": "Offer", priceCurrency: "USD", availability: "https://schema.org/InStock", seller });
    expect(JSON.stringify(offer)).not.toMatch(/rice":\s*"\d/);
  });

  it("never publishes a reference or list price", () => {
    for (const p of products) {
      const text = JSON.stringify(productOffer(p));
      if (p.purchaseMode === "quote") expect(text, p.slug).not.toContain('"price"');
    }
  });

  it("marks an out-of-stock buyable product as out of stock", () => {
    const offer = productOffer({ ...bySlug("lw-scientific-biovid-4k"), inStock: false });
    expect(offer.availability).toBe("https://schema.org/OutOfStock");
  });
});
