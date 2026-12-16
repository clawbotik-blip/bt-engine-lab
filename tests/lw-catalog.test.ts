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

describe("LW Scientific products without an approved price are quote-only", () => {
  const priced = lwScientificProducts.filter((p) => p.price !== undefined);
  const unpriced = lwScientificProducts.filter((p) => p.price === undefined);

  it("sells the 90 approved products and keeps the other 30 quote-only", () => {
    expect(priced).toHaveLength(90);
    expect(unpriced).toHaveLength(30);
    for (const p of priced) {
      expect(p.purchaseMode, p.sku).toBe("both");
      expect(p.variants, p.sku).toBeUndefined();
      expect(getPurchasable(p.sku)?.price, p.sku).toBe(p.price);
      expect(p.mpn, p.sku).toBeTruthy();
    }
    for (const p of unpriced) {
      expect(p.purchaseMode, p.sku).toBe("quote");
      expect(p.variants, p.sku).toBeUndefined();
      expect(isBuyable(p), p.sku).toBe(false);
      expect(getPurchasable(p.sku), p.sku).toBeUndefined();
      expect(displayPrice(p), p.sku).toBe("Quote only");
    }
  });

  it("is rejected by the checkout server even if a cart asks for a quote-only one", () => {
    for (const p of unpriced) expect(checkCart([{ sku: p.sku, quantity: 1 }]).ok, p.sku).toBe(false);
  });

  it("hides reference prices while the switch is off", () => {
    expect(SHOW_LW_REFERENCE_PRICES).toBe(false);
    const family = lwScientificProducts.find((p) => p.slug === "lw-scientific-zipcombo")!;
    expect(referencePriceLabel(family)).toBeNull();
  });

  it("labels a reference price clearly when the switch is on, and never invents one", () => {
    const family = lwScientificProducts.find((p) => p.slug === "lw-scientific-zipcombo")!;
    const noReference = lwScientificProducts.find((p) => p.referencePriceUsd === null && p.price === undefined)!;
    expect(referencePriceLabel(family, true)).toBe("From $512.61 (reference price)");
    expect(referencePriceLabel(noReference, true)).toBeNull();
    // A product sold at an approved price shows that price, never the reference price.
    const camera = lwScientificProducts.find((p) => p.slug === "lw-scientific-biovid-4k")!;
    expect(referencePriceLabel(camera, true)).toBeNull();
    expect(displayPrice(camera)).toBe("$1,750.00");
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

describe("LW Scientific shipping class", () => {
  const parcelTypes = [
    "cell-counters",
    "dry-baths",
    "microscope-cameras",
    "microscope-illumination",
    "refractometers",
    "shakers-and-rockers",
    "slide-preparation",
    "slide-warmers",
    "tachometers",
    "tube-rotators",
    "vortex-mixers",
  ];
  const centrifuges = lwScientificProducts.filter((p) => p.subcategorySlug === "centrifuges");
  const shipsBy = (slug: string) => lwScientificProducts.find((p) => p.slug === `lw-scientific-${slug}`)!.shippingClass;

  it("ships small product types by parcel and the larger instruments by freight", () => {
    for (const p of lwScientificProducts.filter((p) => p.subcategorySlug !== "centrifuges")) {
      expect(p.shippingClass, p.slug).toBe(parcelTypes.includes(p.subcategorySlug!) ? "parcel" : "freight");
    }
    const priced = lwScientificProducts.filter((p) => p.price !== undefined);
    expect(priced.filter((p) => p.shippingClass === "parcel")).toHaveLength(51);
    expect(priced.filter((p) => p.shippingClass === "freight")).toHaveLength(39);
  });

  it("ships the E8, Zip, MX12, MXU and Combo V24T centrifuges by parcel", () => {
    for (const slug of [
      "e8", "e8-portafuge", "e8c-u8af-1503", "e8c-u8at-crt3", "zipcombo", "zcc-06ad-02t3", "zip-iq-tt",
      "mx12", "mmc-12md-02t1", "mmc-24md-02t1", "mhc-2412-77t1", "mhc-24hd-75t1",
      "mxutouch", "muc-08at-15t3", "muc-06st-15t3", "muc-06ht-15t3",
      "combo-v24t",
    ]) {
      expect(shipsBy(slug), slug).toBe("parcel");
    }
    expect(centrifuges.filter((p) => p.shippingClass === "parcel")).toHaveLength(27);
  });

  it("keeps the MX5 centrifuges on freight", () => {
    for (const slug of ["mx5", "m5c-08su-15t1", "m5c-24au-15t1", "m5c-bksu-15t1", "m5c-bksu-50t1"]) {
      expect(shipsBy(slug), slug).toBe("freight");
    }
    expect(centrifuges.filter((p) => p.shippingClass === "freight")).toHaveLength(5);
  });

  it("keeps microscopes, incubators and water baths on freight", () => {
    for (const type of ["microscopes", "incubators", "water-baths"]) {
      for (const p of lwScientificProducts.filter((p) => p.subcategorySlug === type)) {
        expect(p.shippingClass, p.slug).toBe("freight");
      }
    }
  });
});
