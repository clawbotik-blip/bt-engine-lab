import Image from "next/image";
import Link from "next/link";
import { showcaseTypes } from "@/lib/catalog-showcase";
import { browsableCategories, products, subcategories } from "@/lib/products";

const Arrow = () => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
    <path d="M4 10h12M11 5l5 5-5 5" />
  </svg>
);

/**
 * Home page catalog section: one wide photo banner per category, then a grid
 * of the largest product types, each with a product photo.
 */
export default function CatalogShowcase() {
  const types = showcaseTypes(6);

  return (
    <div className="mt-12 space-y-6">
      {browsableCategories.map((category, i) => (
        <Link
          key={category.slug}
          href={`/products?category=${category.slug}`}
          className="group relative block overflow-hidden rounded-2xl bg-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2"
        >
          <div className="relative aspect-[4/5] sm:aspect-[16/9] lg:aspect-[21/9]">
            <Image
              src={category.imageUrl}
              alt=""
              fill
              priority={i === 0}
              sizes="(min-width: 1280px) 1200px, 100vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-navy via-brand-navy/70 to-brand-navy/10 sm:bg-gradient-to-r sm:from-brand-navy/90 sm:via-brand-navy/55 sm:to-transparent" aria-hidden="true" />
          </div>
          <div className="absolute inset-0 flex flex-col justify-end p-6 sm:justify-center sm:p-10 lg:p-14">
            <p className="eyebrow text-cyan-400">
              {products.filter((p) => p.categorySlug === category.slug).length} instruments
              <span className="hidden sm:inline"> · {subcategories.filter((s) => s.categorySlug === category.slug).length} product types</span>
            </p>
            <h3 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">{category.name}</h3>
            <p className="mt-3 max-w-md text-base leading-relaxed text-slate-200">{category.blurb}</p>
            <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-md bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-brand-navy transition-colors group-hover:bg-cyan-400">
              Browse products <Arrow />
            </span>
          </div>
        </Link>
      ))}

      <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
        {types.map((type) => (
          <li key={type.slug}>
            <Link
              href={`/products?sub=${type.slug}`}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow duration-300 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2"
            >
              <div className="relative aspect-[4/3] bg-white">
                <Image
                  src={type.imageUrl}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 400px, 50vw"
                  className="object-contain p-4 transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:p-8"
                />
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-4 sm:px-6">
                <div>
                  <h3 className="text-base font-semibold text-brand-navy sm:text-lg">{type.name}</h3>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {type.count} {type.count === 1 ? "model" : "models"}
                  </p>
                </div>
                <span className="hidden h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-slate-100 text-brand-navy transition-colors group-hover:bg-cyan-500 sm:flex">
                  <Arrow />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
