import { describe, expect, it } from "vitest";
import { getProductBySlug, products, variantsFromModels, type Product } from "@/lib/products";
import { SKU_FORMAT } from "@/lib/sku";
import {
  displayPrice,
  formatCents,
  getPurchasable,
  isBuyable,
  listPurchasable,
  purchasablesFor,
  variantItemName,
} from "@/lib/purchasable";

function productBySlug(slug: string): Product {
  const product = getProductBySlug(slug);
  if (!product) throw new Error(`missing product ${slug}`);
  return product;
}

describe("getPurchasable", () => {
  it("prices an incubator model in cents with parcel shipping", () => {
    expect(getPurchasable("BTE-CLT-INC-0002")).toMatchObject({
      productId: "inc-001",
      productSlug: "sco-co2-incubators",
      sku: "BTE-CLT-INC-0002",
      price: 418800,
      currency: "usd",
      shippingClass: "parcel",
    });
  });

  it("gives every SCO, SMI and SRI incubator model a $350 shipping rate, and nothing else", () => {
    const large = new Set(["sco-co2-incubators", "smi-microbiological-incubators", "sri-refrigerated-incubators"]);
    for (const item of listPurchasable()) {
      expect(item.shippingCents, item.sku).toBe(large.has(item.productSlug) ? 35000 : undefined);
    }
    expect(listPurchasable().filter((item) => item.shippingCents !== undefined)).toHaveLength(46);
  });

  it("prices the 230V variant separately", () => {
    expect(getPurchasable("BTE-CLT-INC-0003")?.price).toBe(460800);
    expect(getPurchasable("BTE-CLT-INC-0019")?.price).toBe(1797600);
  });

  it("names a series variant model first, without repeating the series", () => {
    expect(getPurchasable("BTE-CLT-INC-0021")?.name).toBe(
      "SMI2 Microbiological Incubator (Benchtop Single, 2 cu.ft, 115V)",
    );
  });

  it("names a variant whose label repeats the model by brand and label only", () => {
    expect(variantItemName("Labnet Spectrafuge 16M Microcentrifuge", "Spectrafuge 16M microcentrifuge, standard gray, 120V")).toBe(
      "Labnet Spectrafuge 16M microcentrifuge, standard gray, 120V",
    );
  });

  it("keeps product name and label when the label adds a new detail", () => {
    expect(variantItemName("LW Scientific ZipCombo", "with 8-place rotor")).toBe(
      "LW Scientific ZipCombo — with 8-place rotor",
    );
  });

  it("keeps the series name when the label is not a model with details", () => {
    expect(variantItemName("SMI Series — Microbiological Incubators", "Custom build")).toBe(
      "SMI Series — Microbiological Incubators — Custom build",
    );
  });

  it("gives every purchasable item a distinct name", () => {
    const names = listPurchasable().map((item) => item.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("returns undefined for an unpriced, quote-only product", () => {
    expect(getPurchasable("BP-TPEX-100")).toBeUndefined();
  });

  it("returns undefined for unknown and empty SKUs", () => {
    expect(getPurchasable("nope")).toBeUndefined();
    expect(getPurchasable("")).toBeUndefined();
  });
});

describe("listPurchasable", () => {
  it("lists every incubator model in both voltages", () => {
    // 23 models in the SCO, SMI and SRI series, each in 115V and 230V.
    const incubatorSlugs = new Set(products.filter((p) => p.models).map((p) => p.slug));
    expect(listPurchasable().filter((p) => incubatorSlugs.has(p.productSlug))).toHaveLength(46);
    expect(getPurchasable("SSI2")).toBeUndefined();
  });

  it("has only positive integer cent prices", () => {
    expect(listPurchasable().every((p) => Number.isInteger(p.price) && p.price > 0)).toBe(true);
  });

  it("has unique SKUs", () => {
    const skus = listPurchasable().map((p) => p.sku);
    expect(new Set(skus).size).toBe(skus.length);
  });
});

describe("purchasablesFor", () => {
  const priced: Product = {
    ...productBySlug("lw-scientific-zipcombo"),
    purchaseMode: "buy",
    price: 24900,
    inStock: true,
  };

  it("makes a single-price product purchasable under its own SKU and name", () => {
    expect(purchasablesFor(priced)).toEqual([
      {
        productId: priced.id,
        productSlug: priced.slug,
        sku: priced.sku,
        mpn: undefined,
        name: "LW Scientific ZipCombo",
        price: 24900,
        currency: "usd",
        shippingClass: "parcel",
      },
    ]);
    expect(isBuyable(priced)).toBe(true);
  });

  it("refuses a priced product that is quote-only", () => {
    expect(purchasablesFor({ ...priced, purchaseMode: "quote" })).toEqual([]);
    expect(isBuyable({ ...priced, purchaseMode: "quote" })).toBe(false);
  });

  it("refuses a priced product that is out of stock", () => {
    expect(purchasablesFor({ ...priced, inStock: false })).toEqual([]);
  });

  it("refuses non-integer and non-positive prices", () => {
    expect(purchasablesFor({ ...priced, price: 0 })).toEqual([]);
    expect(purchasablesFor({ ...priced, price: 249.5 })).toEqual([]);
  });
});

describe("variantsFromModels", () => {
  it("yields a 115V and a 230V variant per model", () => {
    expect(
      variantsFromModels([
        { type: "Air Jacket", capacity_cuft: 5, sku_115v: "A", price_115v_usd: 5000, sku_230v: "A-2", price_230v_usd: 5695 },
      ]),
    ).toEqual([
      { sku: "A", label: "A (Air Jacket, 5 cu.ft, 115V)", price: 500000 },
      { sku: "A-2", label: "A-2 (Air Jacket, 5 cu.ft, 230V)", price: 569500 },
    ]);
  });
});

describe("price display", () => {
  it("formats cents as dollars", () => {
    expect(formatCents(418800)).toBe("$4,188.00");
    expect(formatCents(0)).toBe("$0.00");
  });

  it("shows the lowest variant price with From", () => {
    expect(displayPrice(productBySlug("sco-co2-incubators"))).toBe("From $4,188.00");
  });

  it("shows Quote only for an unpriced product", () => {
    expect(displayPrice(productBySlug("lw-scientific-zipcombo"))).toBe("Quote only");
  });

  it("marks the catalog's buyable products", () => {
    expect(isBuyable(productBySlug("sco-co2-incubators"))).toBe(true);
    expect(isBuyable(productBySlug("lw-scientific-zipcombo"))).toBe(false);
    expect(isBuyable(productBySlug("labnet-fastpette-pro"))).toBe(true);
  });
});

describe("every buyable item", () => {
  it("has a BT Engine Lab SKU and a whole-cent price above zero", () => {
    for (const item of listPurchasable()) {
      expect(item.sku, item.name).toMatch(SKU_FORMAT);
      expect(Number.isInteger(item.price) && item.price > 0, item.sku).toBe(true);
    }
  });

  it("belongs to a product that is not quote-only", () => {
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    for (const item of listPurchasable()) {
      expect(bySlug.get(item.productSlug)?.purchaseMode, item.sku).not.toBe("quote");
    }
    for (const p of products.filter((p) => p.purchaseMode === "quote")) {
      expect(isBuyable(p), p.slug).toBe(false);
      for (const v of p.quoteVariants ?? []) expect(getPurchasable(v.sku), v.sku).toBeUndefined();
    }
  });
});
