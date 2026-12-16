import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { isStudioPhoto } from "@/lib/photos";
import { products, subcategories } from "@/lib/products";
import { labnetLineups, labnetProducts } from "@/lib/products-labnet";
import { displayPrice, getPurchasable, isBuyable, listPriceLabel, referencePriceLabel } from "@/lib/purchasable";
import { checkCart } from "@/lib/server/checkout";

const bySlug = (slug: string) => labnetProducts.find((p) => p.slug === slug)!;
/** Every model of every family, buyable or quote-only. */
const allVariants = labnetProducts.flatMap((p) => labnetLineups[p.slug]);
const quoteOnlyModels = labnetProducts.flatMap((p) => p.quoteVariants ?? []);
const buyableModels = labnetProducts.flatMap((p) => p.variants ?? []);

describe("Labnet catalog", () => {
  it("adds 10 Labnet product families with 33 SKUs under Lab Equipment", () => {
    expect(labnetProducts).toHaveLength(10);
    expect(allVariants).toHaveLength(33);
    for (const p of labnetProducts) {
      expect(p.brand).toBe("Labnet");
      expect(p.categorySlug).toBe("lab-equipment");
      expect(products).toContain(p);
    }
  });

  it("keeps product ids, slugs and SKUs unique, and model SKUs unique", () => {
    for (const key of ["id", "slug", "sku"] as const) {
      const values = products.map((p) => p[key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
    const skus = allVariants.map((v) => v.sku);
    expect(new Set(skus).size).toBe(skus.length);
  });

  it("lists the models of each family", () => {
    expect(labnetLineups["labnet-spectrafuge-16m"].map((v) => v.mpn)).toEqual(["C0160", "C0160-R"]);
    expect(labnetLineups["labnet-excel-electronic-pipettors"]).toHaveLength(12);
    expect(labnetLineups["labnet-mini-microcentrifuge"]).toHaveLength(3);
    // Each model is either buyable or quote-only, never both and never lost.
    expect(buyableModels.length + quoteOnlyModels.length).toBe(33);
    expect(new Set([...buyableModels, ...quoteOnlyModels].map((v) => v.sku)).size).toBe(33);
    for (const v of allVariants) {
      expect(v.description.length, v.sku).toBeGreaterThan(5);
      expect(v.listPriceUsd, v.sku).toBeGreaterThan(0);
    }
  });

  it("uses the lowest list price of a family as its reference price", () => {
    for (const p of labnetProducts) {
      expect(p.referencePriceUsd, p.sku).toBe(Math.min(...labnetLineups[p.slug].map((v) => v.listPriceUsd)));
    }
    expect(bySlug("labnet-spectrafuge-16m").referencePriceUsd).toBe(1499.79);
  });

  it("files each family under a product type", () => {
    const types = Object.fromEntries(labnetProducts.map((p) => [p.slug, p.subcategorySlug]));
    expect(types["labnet-spectrafuge-16m"]).toBe("centrifuges");
    expect(types["labnet-multigene-optimax"]).toBe("thermal-cyclers");
    expect(types["labnet-accuseal-plate-sealer"]).toBe("plate-sealers");
    expect(types["labnet-fastpette-pro"]).toBe("liquid-handling");
    expect(subcategories.find((s) => s.slug === "liquid-handling")).toMatchObject({ name: "Liquid Handling", count: 5 });
  });

  it("gives every family its own photo of 600 px or more, stored in the repo", () => {
    const leads = labnetProducts.map((p) => p.imageUrl);
    expect(new Set(leads).size).toBe(10);
    for (const p of labnetProducts) {
      expect(p.imageUrl).toBe(p.images![0]);
      expect(isStudioPhoto(p.imageUrl), p.sku).toBe(true);
      for (const src of [...p.images!, ...labnetLineups[p.slug].flatMap((v) => (v.image ? [v.image] : []))]) {
        expect(src).toMatch(/^\/images\/products\/labnet\/[a-z0-9-]+\.jpg$/);
        expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
        expect(p.images, src).toContain(src);
      }
    }
  });

  it("is in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    for (const p of labnetProducts) {
      expect(urls.some((url) => url.endsWith(`/products/${p.slug}`)), p.slug).toBe(true);
    }
  });
});

describe("Labnet models without an approved price are quote-only", () => {
  it("sells the 24 approved models and no others", () => {
    expect(buyableModels).toHaveLength(24);
    expect(quoteOnlyModels).toHaveLength(9);
    for (const v of buyableModels) {
      expect(getPurchasable(v.sku)?.price, v.sku).toBe(v.price);
      expect(Number.isInteger(v.price) && v.price > 0, v.sku).toBe(true);
    }
    for (const v of quoteOnlyModels) expect(getPurchasable(v.sku), v.sku).toBeUndefined();
  });

  it("keeps a family with no approved model fully quote-only", () => {
    const quoteOnlyFamilies = labnetProducts.filter((p) => !p.variants);
    // None of the Mini Microcentrifuge colours was found at two distributors.
    expect(quoteOnlyFamilies.map((p) => p.slug)).toEqual(["labnet-mini-microcentrifuge"]);
    for (const p of labnetProducts) {
      expect(p.price, p.sku).toBeUndefined();
      expect(p.purchaseMode, p.sku).toBe(p.variants ? "both" : "quote");
      expect(isBuyable(p), p.sku).toBe(p.variants !== undefined);
      if (!p.variants) expect(displayPrice(p), p.sku).toBe("Quote only");
    }
  });

  it("is rejected by the checkout server even if a cart asks for one", () => {
    for (const v of quoteOnlyModels) expect(checkCart([{ sku: v.sku, quantity: 1 }]).ok, v.sku).toBe(false);
    // The manufacturer's part number is not a SKU and buys nothing either.
    expect(checkCart([{ sku: "C0160", quantity: 1 }]).ok).toBe(false);
  });

  it("hides list prices while the switch is off, and labels them when it is on", () => {
    const spectrafuge = bySlug("labnet-spectrafuge-16m");
    const model = spectrafuge.quoteVariants![0];
    expect(referencePriceLabel(spectrafuge)).toBeNull();
    expect(listPriceLabel(model)).toBeNull();
    expect(listPriceLabel(model, true)).toBe("$1,499.79");
    // A family that can be bought shows its real price, never a reference price.
    expect(referencePriceLabel(spectrafuge, true)).toBeNull();
  });

  it("keeps the distributor's promo prices out of the site data", () => {
    const source = readFileSync(join(process.cwd(), "lib/products-labnet.ts"), "utf8").toLowerCase();
    for (const word of ["promo", "midsci", "labvalues", "899.87"]) expect(source, word).not.toContain(word);
    expect(JSON.stringify(labnetProducts).toLowerCase()).not.toContain("promo");
  });
});
