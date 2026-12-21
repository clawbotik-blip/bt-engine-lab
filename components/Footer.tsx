import Link from "next/link";
import { BUSINESS, POLICY_LINKS } from "@/lib/business";
import { subcategories } from "@/lib/products";
import { PAYMENT_METHODS_NOTICE, PRICES_IN_USD } from "@/lib/store-copy";

const productsLinks = [
  { label: "All Products", href: "/products" },
  ...subcategories.slice(0, 5).map((s) => ({ label: s.name, href: `/products?sub=${s.slug}` })),
];

const solutionsLinks = [
  { label: "Proteomics",    href: "/solutions/proteomics" },
  { label: "Genomics",      href: "/solutions/genomics" },
  { label: "Cell Biology",  href: "/solutions/cell-biology" },
  { label: "Biochemistry",  href: "/solutions/biochemistry" },
];

const companyLinks = [
  { label: "About Us",       href: "/about" },
  { label: "Services",       href: "/services" },
  { label: "Contact",        href: "/contact" },
  { label: "Request a Quote",href: "/request-quote" },
  { label: "Financing",      href: "/financing" },
];

export default function Footer() {
  return (
    <footer className="bg-navy-900 text-white" aria-label="Site footer">
      <div className="container-wide py-16">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4 lg:grid-cols-5">
          {/* Brand column */}
          <div className="col-span-2 lg:col-span-2 space-y-5">
            <div className="flex items-center gap-2.5">
              <LogoMark />
              <span className="font-bold text-base">BT Engine Lab</span>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed max-w-xs">
              Microscopes, centrifuges, incubators, pipettors, and bench instruments for research, clinical, and teaching labs.
            </p>
            {/* NAP */}
            <address className="not-italic text-sm text-slate-400 space-y-1">
              <div className="text-slate-300">{BUSINESS.legalName}</div>
              {BUSINESS.addressLines.map((line) => (
                <div key={line}>{line}</div>
              ))}
              <div>
                <a href={BUSINESS.phoneHref} className="hover:text-cyan-400 transition-colors">
                  {BUSINESS.phoneDisplay}
                </a>
              </div>
              {BUSINESS.supportEmail && (
                <div>
                  <a href={`mailto:${BUSINESS.supportEmail}`} className="hover:text-cyan-400 transition-colors">
                    {BUSINESS.supportEmail}
                  </a>
                </div>
              )}
              <div>{BUSINESS.hours}</div>
            </address>
          </div>

          {/* Products */}
          <nav aria-label="Products links">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">Products</h3>
            <ul className="space-y-2" role="list">
              {productsLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-slate-300 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Solutions */}
          <nav aria-label="Solutions links">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">Solutions</h3>
            <ul className="space-y-2" role="list">
              {solutionsLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-slate-300 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Company */}
          <nav aria-label="Company links">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-400 mb-4">Company</h3>
            <ul className="space-y-2" role="list">
              {companyLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-slate-300 hover:text-white transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      {/* Payment methods */}
      <div className="border-t border-white/10">
        <p className="container-wide py-4 text-xs text-slate-400 text-center sm:text-left">
          {PAYMENT_METHODS_NOTICE} {PRICES_IN_USD}. Payments are processed securely by Stripe.
        </p>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/10">
        <div className="container-wide py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} {BUSINESS.legalName}. All rights reserved.</p>
          <nav aria-label="Store policies" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {POLICY_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-slate-300 transition-colors">
                {link.label}
              </Link>
            ))}
            <Link href="/contact" className="hover:text-slate-300 transition-colors">Contact</Link>
            <Link href="/sitemap.xml" className="hover:text-slate-300 transition-colors">Sitemap</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

function LogoMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect width="28" height="28" rx="6" fill="#06B6D4" />
      <circle cx="14" cy="10" r="3"   fill="white" />
      <circle cx="8"  cy="20" r="2.5" fill="white" fillOpacity="0.7" />
      <circle cx="20" cy="20" r="2.5" fill="white" fillOpacity="0.7" />
      <line x1="14" y1="13" x2="8"  y2="17.5" stroke="white" strokeWidth="1.5" strokeOpacity="0.5" />
      <line x1="14" y1="13" x2="20" y2="17.5" stroke="white" strokeWidth="1.5" strokeOpacity="0.5" />
      <line x1="8"  y1="20" x2="20" y2="20"   stroke="white" strokeWidth="1.5" strokeOpacity="0.3" />
    </svg>
  );
}
