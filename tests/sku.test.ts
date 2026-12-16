import { describe, expect, it } from "vitest";
import { products } from "@/lib/products";
import { SKU_FORMAT, assignSkus, catalogUnits, unitKey, type SkuUnit } from "@/lib/sku";

const units = catalogUnits(products);

describe("catalog SKUs", () => {
  it("covers every product, buyable model and quote-only model", () => {
    const expected = products.reduce(
      (n, p) => n + 1 + (p.variants?.length ?? 0) + (p.quoteVariants?.length ?? 0),
      0,
    );
    expect(units).toHaveLength(expected);
    expect(units).toHaveLength(212);
  });

  it("gives every unit a SKU in the BTE-<BRAND>-<TYPE>-<NNNN> format", () => {
    for (const unit of units) {
      expect(unit.sku, unitKey(unit)).toMatch(SKU_FORMAT);
    }
  });

  it("uses each SKU once across the whole catalog", () => {
    const skus = units.map((u) => u.sku);
    expect(new Set(skus).size).toBe(skus.length);
  });

  it("holds exactly the SKUs the generator would assign", () => {
    const assigned = assignSkus(units);
    for (const unit of units) {
      expect(unit.sku, unitKey(unit)).toBe(assigned.get(unitKey(unit)));
    }
  });

  it("gives each incubator voltage its own SKU and keeps the model code as the part number", () => {
    const sco = products.find((p) => p.slug === "sco-co2-incubators")!;
    const [v115, v230] = sco.variants!;
    expect(v115.mpn).toBe("SCO2W");
    expect(v230.mpn).toBe("SCO2W-2");
    expect(v115.sku).not.toBe(v230.sku);
    expect(v115.label).toBe("SCO2W (Water Jacket, 1.8 cu.ft, 115V)");
    expect(sco.models![0].sku_115v).toBe(v115.sku);
  });

  it("keeps manufacturer part numbers and never makes one up", () => {
    const bySlug = (slug: string) => products.find((p) => p.slug === slug)!;
    expect(bySlug("lw-scientific-zcc-06ad-02t3").mpn).toBe("ZCC-06AD-02T3");
    // A product family listed by name has no single part number.
    expect(bySlug("lw-scientific-zipcombo").mpn).toBeUndefined();
    expect(bySlug("sco-co2-incubators").mpn).toBeUndefined();
    const spectrafuge = bySlug("labnet-spectrafuge-16m");
    expect(spectrafuge.variants!.map((v) => v.mpn)).toEqual(["C0160"]);
    expect(spectrafuge.quoteVariants!.map((v) => v.mpn)).toEqual(["C0160-R"]);
    for (const unit of units) {
      if (unit.mpn !== undefined) {
        expect(unit.mpn.trim(), unitKey(unit)).not.toBe("");
        expect(unit.mpn, unitKey(unit)).not.toMatch(SKU_FORMAT);
      }
    }
  });
});

describe("assignSkus", () => {
  const unit = (slug: string, kind: SkuUnit["kind"], index: number, typeCode = "CEN"): SkuUnit => ({
    slug,
    kind,
    index,
    label: "",
    brandCode: "LWS",
    typeCode,
    sku: "anything",
  });

  it("numbers by slug, then product before its models, whatever order it is given", () => {
    const list = [unit("b", "quoteVariant", 1), unit("b", "product", 0), unit("a", "product", 0), unit("b", "quoteVariant", 0)];
    const assigned = assignSkus(list);
    expect(assigned.get("a#product#0")).toBe("BTE-LWS-CEN-0001");
    expect(assigned.get("b#product#0")).toBe("BTE-LWS-CEN-0002");
    expect(assigned.get("b#model#0")).toBe("BTE-LWS-CEN-0003");
    expect(assigned.get("b#model#1")).toBe("BTE-LWS-CEN-0004");
    expect([...assignSkus([...list].reverse())]).toEqual(expect.arrayContaining([...assigned]));
  });

  it("keeps a model's SKU when it moves from quote-only to buyable", () => {
    const before = assignSkus([unit("a", "product", 0), unit("a", "quoteVariant", 0), unit("a", "quoteVariant", 1)]);
    const after = assignSkus([unit("a", "product", 0), unit("a", "quoteVariant", 0), unit("a", "variant", 1)]);
    expect([...after]).toEqual([...before]);
  });

  it("orders a product's models by their place in its model list, whichever list they are in", () => {
    const product = {
      ...products.find((p) => p.slug === "labnet-spectrafuge-16m")!,
      variants: [{ sku: "second", label: "second", price: 100, position: 1 }],
      quoteVariants: [{ sku: "first", description: "first", listPriceUsd: 1, position: 0 }],
    };
    expect(catalogUnits([product]).map((u) => [u.sku, u.index])).toEqual([
      [product.sku, 0],
      ["first", 0],
      ["second", 1],
    ]);
  });

  it("counts each brand and type separately", () => {
    const assigned = assignSkus([unit("a", "product", 0, "CEN"), unit("b", "product", 0, "MIC")]);
    expect(assigned.get("a#product#0")).toBe("BTE-LWS-CEN-0001");
    expect(assigned.get("b#product#0")).toBe("BTE-LWS-MIC-0001");
  });

  it("fails when the same unit is listed twice", () => {
    expect(() => assignSkus([unit("a", "product", 0), unit("a", "product", 0)])).toThrow(/Duplicate/);
  });
});
