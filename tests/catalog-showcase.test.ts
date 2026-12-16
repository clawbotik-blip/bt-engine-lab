import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { showcaseTypes } from "@/lib/catalog-showcase";
import { isStudioPhoto } from "@/lib/photos";
import { products, subcategories } from "@/lib/products";

describe("showcaseTypes (home page catalog section)", () => {
  it("returns the largest product types, each with its product count", () => {
    const tiles = showcaseTypes(6);
    expect(tiles.map((t) => t.slug)).toEqual(subcategories.slice(0, 6).map((s) => s.slug));
    expect(tiles[0]).toMatchObject({ slug: "microscopes", name: "Microscopes", count: 42 });
  });

  it("gives each type a real product photo of that type, stored in the repo", () => {
    for (const tile of showcaseTypes(subcategories.length)) {
      const owner = products.find((p) => p.imageUrl === tile.imageUrl);
      expect(owner?.subcategorySlug, tile.slug).toBe(tile.slug);
      expect(isStudioPhoto(tile.imageUrl), tile.slug).toBe(true);
      expect(existsSync(join(process.cwd(), "public", tile.imageUrl)), tile.imageUrl).toBe(true);
    }
  });

  it("never shows the same photo twice", () => {
    const photos = showcaseTypes(subcategories.length).map((t) => t.imageUrl);
    expect(new Set(photos).size).toBe(photos.length);
  });
});
