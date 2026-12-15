"use client";

import { useId } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { browsableCategories, subcategories } from "@/lib/products";

const priceTiers = [
  { value: "under-5k",  label: "Under $5,000" },
  { value: "5k-20k",   label: "$5,000 – $20,000" },
  { value: "20k-50k",  label: "$20,000 – $50,000" },
  { value: "over-50k", label: "Over $50,000" },
];

const applications = [
  "Proteomics",
  "Genomics",
  "Cell Biology",
  "Biochemistry",
  "Clinical Research",
  "Drug Discovery",
];

export default function FilterSidebar() {
  // The sidebar is rendered twice (desktop column and small-screen panel), so heading ids must differ.
  const uid          = useId();
  const router       = useRouter();
  const pathname     = usePathname();
  const searchParams = useSearchParams();
  const current      = searchParams.get("category") ?? "";
  const currentPrice = searchParams.get("price") ?? "";
  const currentApp   = searchParams.get("application") ?? "";
  const buyableOnly  = searchParams.get("buyable") === "1";
  const currentSub   = searchParams.get("sub") ?? "";
  // Product types belong to a category: list the ones for the chosen category, or all of them.
  const visibleSubs  = subcategories.filter((s) => !current || s.categorySlug === current);

  function navigate(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (params.get(key) === value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    // A product type from another category would leave the list empty.
    if (key === "category") {
      const sub = subcategories.find((s) => s.slug === params.get("sub"));
      if (sub && params.get("category") && sub.categorySlug !== params.get("category")) params.delete("sub");
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <aside aria-label="Product filters" className="space-y-8">
      {/* Availability */}
      <section aria-labelledby={`${uid}-availability`}>
        <h3 id={`${uid}-availability`} className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">
          Availability
        </h3>
        <label className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-slate-600 hover:bg-slate-50 cursor-pointer">
          <input
            type="checkbox"
            checked={buyableOnly}
            onChange={() => navigate("buyable", "1")}
            className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
          />
          Available to buy online
        </label>
      </section>

      {/* Category */}
      <section aria-labelledby={`${uid}-category`}>
        <h3 id={`${uid}-category`} className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">
          Category
        </h3>
        <ul className="space-y-1" role="list">
          {browsableCategories.map((cat) => {
            const active = current === cat.slug;
            return (
              <li key={cat.slug}>
                <button
                  onClick={() => navigate("category", cat.slug)}
                  aria-pressed={active}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                    active
                      ? "bg-cyan-50 text-cyan-600 font-medium"
                      : "text-slate-600 hover:text-brand-navy hover:bg-slate-50"
                  }`}
                >
                  {cat.name}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Product type */}
      {visibleSubs.length > 0 && (
        <section aria-labelledby={`${uid}-type`}>
          <h3 id={`${uid}-type`} className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">
            Product Type
          </h3>
          <ul className="space-y-1" role="list">
            {visibleSubs.map((sub) => {
              const active = currentSub === sub.slug;
              return (
                <li key={sub.slug}>
                  <button
                    onClick={() => navigate("sub", sub.slug)}
                    aria-pressed={active}
                    className={`w-full flex items-baseline justify-between gap-2 text-left px-3 py-2 rounded-md text-sm transition-colors ${
                      active
                        ? "bg-cyan-50 text-cyan-600 font-medium"
                        : "text-slate-600 hover:text-brand-navy hover:bg-slate-50"
                    }`}
                  >
                    <span>{sub.name}</span>
                    <span className="text-xs text-slate-400 tabular-nums">{sub.count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Application */}
      <section aria-labelledby={`${uid}-application`}>
        <h3 id={`${uid}-application`} className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">
          Application
        </h3>
        <ul className="space-y-1" role="list">
          {applications.map((app) => {
            const slug   = app.toLowerCase().replace(/\s/g, "-");
            const active = currentApp === slug;
            return (
              <li key={app}>
                <button
                  onClick={() => navigate("application", slug)}
                  aria-pressed={active}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                    active
                      ? "bg-cyan-50 text-cyan-600 font-medium"
                      : "text-slate-600 hover:text-brand-navy hover:bg-slate-50"
                  }`}
                >
                  {app}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Price */}
      <section aria-labelledby={`${uid}-price`}>
        <h3 id={`${uid}-price`} className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">
          Price Tier
        </h3>
        <ul className="space-y-1" role="list">
          {priceTiers.map((tier) => {
            const active = currentPrice === tier.value;
            return (
              <li key={tier.value}>
                <button
                  onClick={() => navigate("price", tier.value)}
                  aria-pressed={active}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                    active
                      ? "bg-cyan-50 text-cyan-600 font-medium"
                      : "text-slate-600 hover:text-brand-navy hover:bg-slate-50"
                  }`}
                >
                  {tier.label}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Clear */}
      {(current || currentPrice || currentApp || currentSub || buyableOnly) && (
        <button
          onClick={() => router.push(pathname)}
          className="w-full text-xs font-medium text-slate-400 hover:text-brand-navy transition-colors py-2 border-t border-slate-100"
        >
          Clear all filters
        </button>
      )}
    </aside>
  );
}
