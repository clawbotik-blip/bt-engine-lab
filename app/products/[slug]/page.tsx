import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import AffirmMessage from "@/components/AffirmMessage";
import Breadcrumbs from "@/components/Breadcrumbs";
import ProductCard from "@/components/ProductCard";
import ProductGallery from "@/components/ProductGallery";
import QuoteForm from "@/components/QuoteForm";
import AddToCartButton from "@/components/cart/AddToCartButton";
import { affirmMessageAmount } from "@/lib/affirm-messaging";
import { FINANCING_PRODUCT_LINK, FINANCING_PRODUCT_NOTICE, financingQuoteHref } from "@/lib/financing";
import { isStudioPhoto } from "@/lib/photos";
import { getProductBySlug, getRelatedProducts, products } from "@/lib/products";
import { displayPrice, formatCents, getPurchasable, isBuyable, listPriceLabel, referencePriceLabel } from "@/lib/purchasable";
import { productOffer } from "@/lib/structured-data";
import { FREIGHT_NOTICE, OUT_OF_STOCK_NOTICE, PARCEL_NOTICE, PAYMENT_METHODS_NOTICE, TAX_EXEMPT_NOTICE, unitShippingNotice } from "@/lib/store-copy";

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return {};
  return {
    title: `${product.name} — ${product.brand}`,
    description: product.shortDescription,
    openGraph: {
      images: [{ url: product.imageUrl, width: 800, height: 600, alt: product.name }],
    },
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const related = getRelatedProducts(product, 4);

  // What can be bought online from this page (see lib/purchasable.ts).
  const buyable = isBuyable(product);
  const affirmAmount = affirmMessageAmount(product);
  const hasVariants = (product.variants?.length ?? 0) > 0;
  const ownItem = getPurchasable(product.sku);
  const singleItem = !hasVariants && ownItem?.productId === product.id ? ownItem : undefined;
  const hasAnyPrice = product.price !== undefined || hasVariants;
  const outOfStock = hasAnyPrice && product.purchaseMode !== "quote" && !product.inStock;
  const referencePrice = referencePriceLabel(product);
  const isLocalPhoto = isStudioPhoto(product.imageUrl);
  const quoteHref = `/request-quote?product=${encodeURIComponent(product.name)}&sku=${encodeURIComponent(product.sku)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    brand: { "@type": "Brand", name: product.brand },
    sku: product.sku,
    ...(product.mpn ? { mpn: product.mpn } : {}),
    image: product.images && product.images.length > 0 ? product.images : product.imageUrl,
    offers: productOffer(product),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="pt-24 pb-20">
        <div className="container-wide">
          <Breadcrumbs
            crumbs={[
              { label: "Products", href: "/products" },
              { label: product.category, href: `/products?category=${product.categorySlug}` },
              ...(product.subcategory && product.subcategorySlug
                ? [{ label: product.subcategory, href: `/products?category=${product.categorySlug}&sub=${product.subcategorySlug}` }]
                : []),
              { label: product.name },
            ]}
          />

          {/* Main content */}
          <div className="grid lg:grid-cols-2 gap-12 mt-4">
            {/* Image gallery */}
            <ProductGallery
              images={product.images && product.images.length > 0 ? product.images : [product.imageUrl]}
              name={product.name}
              contain={isLocalPhoto}
            />

            {/* Product info */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-1">{product.brand}</p>
              <h1 className="text-2xl sm:text-3xl font-bold text-brand-navy leading-tight mb-2">
                {product.name}
              </h1>
              <p className="text-sm text-slate-400 mb-5">
                SKU: <span className="font-mono">{product.sku}</span>
                {product.mpn && (
                  <>
                    {" · "}Mfr. part #: <span className="font-mono">{product.mpn}</span>
                  </>
                )}
              </p>
              <p className="text-slate-600 leading-relaxed mb-8">{product.shortDescription}</p>

              {/* Applications */}
              {product.applications.length > 0 && (
              <div className="mb-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-3">Applications</p>
                <div className="flex flex-wrap gap-2">
                  {product.applications.map((app) => (
                    <span key={app} className="inline-block px-3 py-1 rounded-full bg-cyan-50 text-cyan-700 text-xs font-medium">
                      {app}
                    </span>
                  ))}
                </div>
              </div>
              )}

              {/* Quote CTA */}
              {buyable && (
                <p className="text-2xl font-bold text-brand-navy mb-4">
                  {displayPrice(product)} <span className="text-sm font-medium text-slate-500">USD</span>
                </p>
              )}
              {buyable && affirmAmount !== null && <AffirmMessage amountCents={affirmAmount} className="mb-4 min-h-7" />}
              {referencePrice && (
                <p className="text-lg font-semibold text-slate-600 mb-4">
                  {referencePrice}
                  <span className="block text-xs font-normal text-slate-400">
                    Shown for guidance only. Request a quote for our price.
                  </span>
                </p>
              )}
              {outOfStock && (
                <p className="text-sm font-semibold text-slate-500 mb-4">{OUT_OF_STOCK_NOTICE}</p>
              )}
              <div className="flex gap-3 flex-wrap">
                {singleItem && (
                  <>
                    <AddToCartButton sku={singleItem.sku} />
                    <AddToCartButton sku={singleItem.sku} buyNow className="btn-outline px-6 py-3" />
                  </>
                )}
                {buyable && !singleItem && (
                  <a href="#models-heading" className="btn-primary px-6 py-3">
                    Choose a Model
                  </a>
                )}
                {product.purchaseMode !== "buy" && (
                  <Link
                    href={quoteHref}
                    className={buyable ? "btn-outline px-6 py-3" : "btn-primary px-6 py-3"}
                  >
                    Request a Quote
                  </Link>
                )}
                <Link href="/contact" className="btn-outline px-6 py-3">
                  Ask a Question
                </Link>
              </div>
              <div className="mt-4 space-y-1 text-xs text-slate-500">
                {buyable && (
                  <p>
                    {product.shippingClass === "freight"
                      ? FREIGHT_NOTICE
                      : product.shippingCents !== undefined
                        ? unitShippingNotice(product.shippingCents)
                        : PARCEL_NOTICE}
                  </p>
                )}
                {buyable && product.leadTimeDays !== undefined && <p>Typical lead time: {product.leadTimeDays} days.</p>}
                {buyable && (
                  <p>
                    <Link href="/request-quote" className="underline underline-offset-2 hover:text-brand-navy">
                      {TAX_EXEMPT_NOTICE}
                    </Link>
                  </p>
                )}
                {!buyable && <p>This item is sold by quote. Shipping is quoted with your price.</p>}
                <p>
                  {FINANCING_PRODUCT_NOTICE}{" "}
                  <Link
                    href={financingQuoteHref(product)}
                    className="underline underline-offset-2 hover:text-brand-navy"
                  >
                    {FINANCING_PRODUCT_LINK}
                  </Link>
                </p>
                <p>
                  <Link href="/legal/shipping" className="underline underline-offset-2 hover:text-brand-navy">
                    Shipping
                  </Link>
                  {" · "}
                  <Link href="/legal/returns" className="underline underline-offset-2 hover:text-brand-navy">
                    Returns &amp; Refunds
                  </Link>
                  {buyable && <> · {PAYMENT_METHODS_NOTICE}</>}
                </p>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-16 border-t border-slate-100 pt-12">
            <div className="grid lg:grid-cols-3 gap-12">
              {/* Overview + Specs */}
              <div className="lg:col-span-2 space-y-10">
                <section aria-labelledby="overview-heading">
                  <h2 id="overview-heading" className="text-xl font-bold text-brand-navy mb-4">Overview</h2>
                  <p className="text-slate-600 leading-relaxed">{product.description}</p>
                </section>

                {Object.keys(product.specifications).length > 0 && (
                <section aria-labelledby="specs-heading">
                  <h2 id="specs-heading" className="text-xl font-bold text-brand-navy mb-4">Specifications</h2>
                  <div className="rounded-xl border border-slate-100 overflow-hidden">
                    <table className="w-full text-sm" aria-label={`${product.name} specifications`}>
                      <tbody>
                        {Object.entries(product.specifications).map(([key, val], i) => (
                          <tr key={key} className={i % 2 === 0 ? "bg-brand-light" : "bg-white"}>
                            <th scope="row" className="px-5 py-3 text-left font-medium text-slate-700 w-44">{key}</th>
                            <td className="px-5 py-3 text-slate-600">{val}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
                )}

                {!product.models && product.variants && product.variants.length > 0 && (
                  <section aria-labelledby="models-heading">
                    <h2 id="models-heading" className="scroll-mt-24 text-xl font-bold text-brand-navy mb-4">Models &amp; Pricing</h2>
                    <div className="rounded-xl border border-slate-100 overflow-x-auto">
                      <table className="w-full text-sm min-w-[720px]" aria-label={`${product.name} models and prices`}>
                        <thead>
                          <tr className="bg-brand-navy text-white text-left">
                            <th className="px-4 py-3 font-medium">SKU</th>
                            <th className="px-4 py-3 font-medium">Mfr. part #</th>
                            <th className="px-4 py-3 font-medium">Description</th>
                            <th className="px-4 py-3 font-medium text-right">Price (USD)</th>
                            <th className="px-4 py-3 font-medium text-center">Buy</th>
                            <th className="px-4 py-3 font-medium text-center">Quote</th>
                          </tr>
                        </thead>
                        <tbody>
                          {product.variants.map((v, i) => (
                            <tr key={v.sku} className={i % 2 === 0 ? "bg-brand-light" : "bg-white"}>
                              <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{v.sku}</td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{v.mpn ?? "—"}</td>
                              <td className="px-4 py-3 text-slate-700">{v.label}</td>
                              <td className="px-4 py-3 text-slate-700 text-right whitespace-nowrap">{formatCents(v.price)}</td>
                              <td className="px-4 py-3 text-center">
                                {getPurchasable(v.sku) ? (
                                  <AddToCartButton
                                    sku={v.sku}
                                    label="Add to Cart"
                                    ariaLabel={`Add ${v.mpn ?? v.sku} to cart`}
                                    className="inline-flex items-center whitespace-nowrap rounded-md border border-navy-900/20 bg-white px-3 py-2 text-xs font-semibold text-brand-navy hover:border-cyan-500 hover:text-cyan-700 transition-colors"
                                  />
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="px-4 py-3 text-center">
                                <Link
                                  href={`/request-quote?product=${encodeURIComponent(product.name + " — " + (v.mpn ?? v.label))}&sku=${encodeURIComponent(v.sku)}`}
                                  aria-label={`Request a quote for ${v.mpn ?? v.sku}`}
                                  className="inline-flex items-center whitespace-nowrap rounded-md bg-cyan-500 px-3 py-1 text-xs font-semibold text-brand-navy hover:bg-cyan-400 transition-colors"
                                >
                                  Quote
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-slate-400 mt-2">
                      Prices in USD, before sales tax and shipping. Contact us for volume pricing.
                    </p>
                  </section>
                )}

                {product.quoteVariants && product.quoteVariants.length > 0 && (
                  <section aria-labelledby="quote-models-heading">
                    <h2 id="quote-models-heading" className="scroll-mt-24 text-xl font-bold text-brand-navy mb-4">
                      {product.variants && product.variants.length > 0 ? "Models Sold by Quote" : <>Models &amp; Pricing</>}
                    </h2>
                    <div className="rounded-xl border border-slate-100 overflow-x-auto">
                      <table className="w-full text-sm min-w-[620px]" aria-label={`${product.name} models and pricing`}>
                        <thead>
                          <tr className="bg-brand-navy text-white text-left">
                            <th className="px-4 py-3 font-medium">SKU</th>
                            <th className="px-4 py-3 font-medium">Mfr. part #</th>
                            <th className="px-4 py-3 font-medium">Description</th>
                            {referencePrice && <th className="px-4 py-3 font-medium text-right">List Price</th>}
                            <th className="px-4 py-3 font-medium text-center">Quote</th>
                          </tr>
                        </thead>
                        <tbody>
                          {product.quoteVariants.map((v, i) => (
                            <tr key={v.sku} className={i % 2 === 0 ? "bg-brand-light" : "bg-white"}>
                              <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{v.sku}</td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{v.mpn ?? "—"}</td>
                              <td className="px-4 py-3 text-slate-700">{v.description}</td>
                              {referencePrice && (
                                <td className="px-4 py-3 text-slate-700 text-right">{listPriceLabel(v) ?? "—"}</td>
                              )}
                              <td className="px-4 py-3 text-center">
                                <Link
                                  href={`/request-quote?product=${encodeURIComponent(product.name + " — " + (v.mpn ?? v.description))}&sku=${encodeURIComponent(v.sku)}`}
                                  aria-label={`Request a quote for ${v.mpn ?? v.sku}`}
                                  className="inline-flex items-center whitespace-nowrap rounded-md bg-cyan-500 px-3 py-1 text-xs font-semibold text-brand-navy hover:bg-cyan-400 transition-colors"
                                >
                                  Request a Quote
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-slate-400 mt-2">
                      {referencePrice
                        ? "Manufacturer list prices in USD, for reference. Request a quote for our price."
                        : "Priced by quote. Tell us the model and quantity and we'll send our price."}
                    </p>
                  </section>
                )}

                {product.models && product.models.length > 0 && (
                  <section aria-labelledby="models-heading">
                    <h2 id="models-heading" className="scroll-mt-24 text-xl font-bold text-brand-navy mb-4">Models &amp; Pricing</h2>
                    <div className="rounded-xl border border-slate-100 overflow-x-auto">
                      <table className="w-full text-sm min-w-[760px]" aria-label={`${product.name} models and pricing`}>
                        <thead>
                          <tr className="bg-brand-navy text-white text-left">
                            <th className="px-4 py-3 font-medium">Type</th>
                            <th className="px-4 py-3 font-medium">Cu.Ft</th>
                            <th className="px-4 py-3 font-medium">115V Mfr. part # / SKU</th>
                            <th className="px-4 py-3 font-medium text-right">115V Price</th>
                            <th className="px-4 py-3 font-medium">230V Mfr. part # / SKU</th>
                            <th className="px-4 py-3 font-medium text-right">230V Price</th>
                            {buyable && <th className="px-4 py-3 font-medium text-center">Buy</th>}
                            <th className="px-4 py-3 font-medium text-center">Quote</th>
                          </tr>
                        </thead>
                        <tbody>
                          {product.models.map((m, i) => (
                            <tr key={m.sku_115v} className={i % 2 === 0 ? "bg-brand-light" : "bg-white"}>
                              <td className="px-4 py-3 text-slate-700 font-medium">{m.type}</td>
                              <td className="px-4 py-3 text-slate-600">{m.capacity_cuft}</td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                                <span className="block text-slate-700">{m.mpn_115v ?? "—"}</span>
                                {m.sku_115v}
                              </td>
                              <td className="px-4 py-3 text-slate-700 text-right">${m.price_115v_usd.toLocaleString()}</td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                                <span className="block text-slate-700">{m.mpn_230v ?? "—"}</span>
                                {m.sku_230v}
                              </td>
                              <td className="px-4 py-3 text-slate-700 text-right">${m.price_230v_usd.toLocaleString()}</td>
                              {buyable && (
                                <td className="px-4 py-3">
                                  <div className="flex items-center justify-center gap-2">
                                    {[
                                      { sku: m.sku_115v, model: m.mpn_115v ?? m.sku_115v, volts: "115V" },
                                      { sku: m.sku_230v, model: m.mpn_230v ?? m.sku_230v, volts: "230V" },
                                    ].map(({ sku, model, volts }) =>
                                      getPurchasable(sku) ? (
                                        <AddToCartButton
                                          key={sku}
                                          sku={sku}
                                          label={`Add ${volts}`}
                                          ariaLabel={`Add ${model} (${volts}) to cart`}
                                          className="inline-flex items-center whitespace-nowrap rounded-md border border-navy-900/20 bg-white px-3 py-2 text-xs font-semibold text-brand-navy hover:border-cyan-500 hover:text-cyan-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                                        />
                                      ) : null,
                                    )}
                                  </div>
                                </td>
                              )}
                              <td className="px-4 py-3 text-center">
                                <Link
                                  href={`/request-quote?product=${encodeURIComponent(product.name + " — " + (m.mpn_115v ?? m.type))}&sku=${m.sku_115v}`}
                                  className="inline-flex items-center rounded-md bg-cyan-500 px-3 py-1 text-xs font-semibold text-brand-navy hover:bg-cyan-400 transition-colors"
                                >
                                  Quote
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-slate-400 mt-2">List prices in USD. Contact us for volume discounts.</p>
                  </section>
                )}

              </div>

              {/* Inline quote form */}
              <aside aria-label="Request a quote">
                <div className="sticky top-24 rounded-2xl border border-slate-100 bg-brand-light p-6 shadow-card">
                  <h2 className="text-base font-bold text-brand-navy mb-1">Request a Quote</h2>
                  <p className="text-xs text-slate-500 mb-5">We&apos;ll respond within one business day.</p>
                  <QuoteForm prefillProduct={`${product.name} (${product.mpn ? `${product.mpn}, ` : ""}${product.sku})`} compact />
                </div>
              </aside>
            </div>
          </div>

          {/* Related products */}
          {related.length > 0 && (
            <section className="mt-20" aria-labelledby="related-heading">
              <h2 id="related-heading" className="text-2xl font-bold text-brand-navy mb-8">Related Products</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {related.map((p, i) => (
                  <ProductCard key={p.id} product={p} index={i} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
