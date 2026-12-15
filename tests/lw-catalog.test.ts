import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { browsableCategories, categories, getRelatedProducts, products, subcategories } from "@/lib/products";
import { lwScientificProducts, SHOW_LW_REFERENCE_PRICES } from "@/lib/products-lw-scientific";
import { displayPrice, getPurchasable, isBuyable, referencePriceLabel } from "@/lib/purchasable";
import { checkCart } from "@/lib/server/checkout";

describe("LW Scientific catalog", () => {
  it("adds 120 LW Scientific products under Lab Equipment", () => {
    expect(lwScientificProducts).toHaveLength(120);
    for (const p of lwScientificProducts) {
      expect(p.brand).toBe("LW Scientific");
      expect(p.categorySlug).toBe("lab-equipment");
      expect(products).toContain(p);
    }
  });

  it("keeps ids, slugs and SKUs unique across the whole catalog", () => {
    for (const key of ["id", "slug", "sku"] as const) {
      const values = products.map((p) => p[key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it("gives every product its own description, 3-5 applications and a subcategory", () => {
    for (const p of lwScientificProducts) {
      expect(p.description.length, p.sku).toBeGreaterThan(80);
      expect(p.applications.length, p.sku).toBeGreaterThanOrEqual(3);
      expect(p.applications.length, p.sku).toBeLessThanOrEqual(5);
      expect(p.subcategory, p.sku).toBeTruthy();
      expect(p.subcategorySlug, p.sku).toMatch(/^[a-z-]+$/);
    }
  });

  it("uses photos stored in the repo, with imageUrl as the first one", () => {
    for (const p of lwScientificProducts) {
      expect(p.images!.length, p.sku).toBeGreaterThanOrEqual(1);
      expect(p.imageUrl).toBe(p.images![0]);
      for (const src of p.images!) {
        expect(src).toMatch(/^\/images\/products\/lw-scientific\/[a-z0-9-]+\.(jpg|png|webp)$/);
        expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
      }
    }
  });

  it("carries no retailer links or names into the site data", () => {
    const serialized = JSON.stringify(lwScientificProducts).toLowerCase();
    expect(serialized).not.toContain("sourceurl");
    expect(serialized).not.toContain("tequipment");
    expect(serialized).not.toContain("cloudinary");
  });

  it("keeps the reference price for 114 products and null for the 6 without one", () => {
    const withPrice = lwScientificProducts.filter((p) => typeof p.referencePriceUsd === "number");
    expect(withPrice).toHaveLength(114);
    expect(lwScientificProducts.filter((p) => p.referencePriceUsd === null)).toHaveLength(6);
  });
});

describe("LW Scientific products are quote-only", () => {
  it("cannot be bought: no price, no variants, not purchasable", () => {
    for (const p of lwScientificProducts) {
      expect(p.purchaseMode, p.sku).toBe("quote");
      expect(p.price, p.sku).toBeUndefined();
      expect(p.variants, p.sku).toBeUndefined();
      expect(isBuyable(p), p.sku).toBe(false);
      expect(getPurchasable(p.sku), p.sku).toBeUndefined();
      expect(displayPrice(p), p.sku).toBe("Quote only");
    }
  });

  it("is rejected by the checkout server even if a cart asks for one", () => {
    const result = checkCart([{ sku: lwScientificProducts[0].sku, quantity: 1 }]);
    expect(result.ok).toBe(false);
  });

  it("hides reference prices while the switch is off", () => {
    expect(SHOW_LW_REFERENCE_PRICES).toBe(false);
    const camera = lwScientificProducts.find((p) => p.slug === "lw-scientific-biovid-4k")!;
    expect(referencePriceLabel(camera)).toBeNull();
  });

  it("labels a reference price clearly when the switch is on, and never invents one", () => {
    const camera = lwScientificProducts.find((p) => p.slug === "lw-scientific-biovid-4k")!;
    const unpriced = lwScientificProducts.find((p) => p.referencePriceUsd === null)!;
    expect(referencePriceLabel(camera, true)).toBe("From $1,586.67 (reference price)");
    expect(referencePriceLabel(unpriced, true)).toBeNull();
    expect(referencePriceLabel(products.find((p) => p.slug === "sco-co2-incubators")!, true)).toBeNull();
  });
});

describe("browsable categories", () => {
  it("lists only categories that have at least one product", () => {
    expect(browsableCategories.map((c) => c.slug)).toEqual(["lab-equipment"]);
    for (const c of browsableCategories) {
      expect(products.some((p) => p.categorySlug === c.slug), c.slug).toBe(true);
    }
  });

  it("keeps every category defined, so an empty one shows again once it has products", () => {
    expect(categories).toHaveLength(6);
  });
});

describe("subcategories", () => {
  it("lists the 18 product types with their counts", () => {
    // 15 from LW Scientific; Labnet adds 3 more and 3 centrifuges.
    expect(subcategories).toHaveLength(18);
    expect(subcategories.reduce((sum, s) => sum + s.count, 0)).toBe(130);
    expect(subcategories.find((s) => s.slug === "centrifuges")).toMatchObject({ name: "Centrifuges", count: 35 });
    expect(subcategories.find((s) => s.slug === "microscopes")).toMatchObject({ name: "Microscopes", count: 42 });
  });

  it("suggests related products of the same type first", () => {
    const centrifuge = lwScientificProducts.find((p) => p.subcategorySlug === "centrifuges")!;
    const related = getRelatedProducts(centrifuge, 4);
    expect(related).toHaveLength(4);
    expect(related.every((p) => p.subcategorySlug === "centrifuges" && p.id !== centrifuge.id)).toBe(true);
  });
});
