import Link from "next/link";

interface Section {
  heading: string;
  paragraphs: string[];
}

interface Props {
  title: string;
  sections: Section[];
}

const POLICY_LINKS = [
  { label: "Terms of Sale", href: "/legal/terms-of-sale" },
  { label: "Shipping", href: "/legal/shipping" },
  { label: "Returns & Refunds", href: "/legal/returns" },
];

/** Shared layout for the store policy pages. The text is placeholder until reviewed. */
export default function LegalPage({ title, sections }: Props) {
  return (
    <div className="pt-28 pb-20 px-6">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow mb-2">Store policies</p>
        <h1 className="text-3xl font-bold text-brand-navy mb-6">{title}</h1>

        <p role="note" className="mb-10 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          TODO: placeholder text — review with counsel before launch
        </p>

        <div className="space-y-8">
          {sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-lg font-bold text-brand-navy mb-2">{section.heading}</h2>
              <div className="space-y-3 text-slate-600 leading-relaxed">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <nav aria-label="Store policies" className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-6 text-sm">
          {POLICY_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-slate-500 underline underline-offset-2 hover:text-brand-navy">
              {link.label}
            </Link>
          ))}
          <Link href="/contact" className="text-slate-500 underline underline-offset-2 hover:text-brand-navy">
            Contact us
          </Link>
        </nav>
      </div>
    </div>
  );
}
