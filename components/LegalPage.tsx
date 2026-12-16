import Link from "next/link";
import { BUSINESS, POLICY, POLICY_LINKS } from "@/lib/business";
import type { PolicySection } from "@/lib/policies";

interface Props {
  title: string;
  sections: PolicySection[];
}

/** Shared layout for the store policy pages: who the seller is, the policy, and links to the others. */
export default function LegalPage({ title, sections }: Props) {
  return (
    <div className="pt-28 pb-20 px-6">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow mb-2">Store policies</p>
        <h1 className="text-3xl font-bold text-brand-navy mb-3">{title}</h1>
        <p className="text-sm text-slate-500 mb-8">Last updated {POLICY.lastUpdated}</p>

        <address className="not-italic mb-10 rounded-md border border-slate-200 bg-brand-light px-4 py-3 text-sm text-slate-600">
          <span className="font-semibold text-brand-navy">{BUSINESS.legalName}</span>
          {" · "}
          {BUSINESS.addressLines.join(", ")}
          {" · "}
          <a href={BUSINESS.phoneHref} className="underline underline-offset-2 hover:text-brand-navy">
            {BUSINESS.phoneDisplay}
          </a>
          {BUSINESS.supportEmail && (
            <>
              {" · "}
              <a href={`mailto:${BUSINESS.supportEmail}`} className="underline underline-offset-2 hover:text-brand-navy">
                {BUSINESS.supportEmail}
              </a>
            </>
          )}
        </address>

        <div className="space-y-8">
          {sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-lg font-bold text-brand-navy mb-2">{section.heading}</h2>
              <div className="space-y-3 text-slate-600 leading-relaxed">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.bullets && (
                  <ul className="list-disc space-y-2 pl-5">
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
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
