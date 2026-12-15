import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isStudioPhoto } from "@/lib/photos";
import { categories, getFeaturedProducts, products } from "@/lib/products";

const publicPath = (src: string) => join(process.cwd(), "public", src);
const ownCatalog = products.filter((p) => p.brand !== "LW Scientific");

describe("site photos", () => {
  it("serves every product and category photo from the repo, not a remote host", () => {
    const all = [
      ...products.flatMap((p) => [p.imageUrl, ...(p.images ?? [])]),
      ...categories.map((c) => c.imageUrl),
    ];
    for (const src of all) {
      expect(src, src).toMatch(/^\/images\/[a-z0-9/_-]+\.(webp|jpg|png)$/);
      expect(existsSync(publicPath(src)), src).toBe(true);
    }
  });

  it("puts imageUrl first in the gallery when a product has one", () => {
    for (const p of products) {
      if (p.images) expect(p.images[0], p.sku).toBe(p.imageUrl);
    }
  });

  it("gives each non-LW product and each category its own photo", () => {
    const leads = [...ownCatalog.map((p) => p.imageUrl), ...categories.map((c) => c.imageUrl)];
    expect(new Set(leads).size).toBe(leads.length);
  });

  it("shows manufacturer shots whole and crops scene photos to fill", () => {
    const bySlug = (slug: string) => products.find((p) => p.slug === slug)!;
    expect(isStudioPhoto(bySlug("lw-scientific-e8").imageUrl)).toBe(true);
    expect(isStudioPhoto(bySlug("sco-co2-incubators").imageUrl)).toBe(true);
    expect(isStudioPhoto(bySlug("ssi-shaking-incubators").imageUrl)).toBe(true);
    for (const c of categories) expect(isStudioPhoto(c.imageUrl), c.slug).toBe(false);
  });

  it("has no hot-linked stock photos left in the pages", () => {
    for (const file of ["app/page.tsx", "app/solutions/proteomics/page.tsx", "lib/products.ts"]) {
      expect(readFileSync(join(process.cwd(), file), "utf8"), file).not.toContain("images.unsplash.com");
    }
  });

  it("lists every photo under public/images in the sources manifest", () => {
    const manifest = readFileSync(publicPath("/images/IMAGE-SOURCES.md"), "utf8");
    const all = new Set([
      ...products.flatMap((p) => [p.imageUrl, ...(p.images ?? [])]),
      ...categories.map((c) => c.imageUrl),
    ]);
    for (const src of all) expect(manifest.includes(src), src).toBe(true);
  });

  it("no longer lists the eight placeholder products", () => {
    const removed = [
      "ultra-proteome-analyzer-x500",
      "2d-gel-electrophoresis-system-pg2000",
      "centrifuge-ultra-24k",
      "thermal-cycler-quantplex96",
      "nexera-uhplc-system",
      "protein-extraction-kit-total",
      "ms-spray-tip-nano-emitter-pack",
      "protease-inhibitor-cocktail-100x",
    ];
    for (const slug of removed) expect(products.find((p) => p.slug === slug), slug).toBeUndefined();
    const brands = new Set(products.map((p) => p.brand));
    for (const brand of ["ProteoTech", "SepTech", "SpinTech", "BioAmp", "ChromPure", "BioPrep", "MSAccess"]) {
      expect(brands.has(brand), brand).toBe(false);
    }
    expect(products).toHaveLength(134);
  });

  it("still has featured products for the home page", () => {
    expect(getFeaturedProducts().length).toBeGreaterThanOrEqual(3);
  });
});
