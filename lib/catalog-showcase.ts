import { isStudioPhoto } from "@/lib/photos";
import { products, subcategories, type Subcategory } from "@/lib/products";

export interface ShowcaseType extends Subcategory {
  /** Lead photo of one product of this type. */
  imageUrl: string;
}

/** The largest product types, each with a product photo to stand for it. */
export function showcaseTypes(limit: number): ShowcaseType[] {
  return subcategories.slice(0, limit).flatMap((type) => {
    const ofType = products.filter((p) => p.subcategorySlug === type.slug);
    const lead = ofType.find((p) => isStudioPhoto(p.imageUrl)) ?? ofType[0];
    return lead ? [{ ...type, imageUrl: lead.imageUrl }] : [];
  });
}
