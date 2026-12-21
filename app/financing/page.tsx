import type { Metadata } from "next";
import Link from "next/link";
import { FINANCING_OPTIONS, financingQuoteHref, type FinancingOption } from "@/lib/financing";

export const metadata: Metadata = {
  title: "Financing — Pay Over Time for Lab Equipment",
  description:
    "Ways to pay for lab equipment from BT Engine Lab: Affirm monthly payments, two-payment split, equipment financing and leasing on request, and purchase orders.",
};

const ACTIONS: Record<FinancingOption["id"], { label: string; href: string }> = {
  affirm: { label: "Browse products", href: "/products" },
  split: { label: "Browse products", href: "/products" },
  equipment: { label: "Ask about financing", href: financingQuoteHref() },
  invoice: { label: "Request a quote", href: "/request-quote" },
};

export default function FinancingPage() {
  return (
    <div className="pt-24 pb-20">
      <div className="bg-gradient-navy py-16 px-6 md:px-10">
        <div className="container-wide max-w-3xl">
          <p className="eyebrow mb-4 text-cyan-400">Financing</p>
          <h1 className="text-4xl sm:text-5xl font-bold text-white tracking-tight mb-4">
            Ways to pay for your lab equipment
          </h1>
          <p className="text-slate-300 text-lg leading-relaxed">
            Pay over time at checkout, split an order into two payments, or ask us about financing and
            leasing for a larger purchase.
          </p>
        </div>
      </div>

      <div className="container-wide mt-12">
        <ul className="grid md:grid-cols-2 gap-6" role="list">
          {FINANCING_OPTIONS.map((option) => {
            const action = ACTIONS[option.id];
            return (
              <li
                key={option.id}
                className="flex flex-col rounded-2xl border border-slate-100 bg-white p-6 shadow-card"
              >
                <h2 className="text-lg font-bold text-brand-navy">{option.title}</h2>
                <p className="mt-1 text-sm font-medium text-slate-700">{option.summary}</p>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">{option.detail}</p>
                <div className="mt-5 pt-1 flex-1 flex items-end">
                  <Link href={action.href} className={option.id === "equipment" ? "btn-primary" : "btn-outline"}>
                    {action.label}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="mt-10 max-w-3xl text-sm text-slate-500 leading-relaxed">
          Questions about paying for an order? Call{" "}
          <a href="tel:+13477773990" className="font-semibold text-cyan-600 hover:text-cyan-500">
            (347) 777-3990
          </a>{" "}
          Monday–Friday, 9 AM–6 PM PT, or{" "}
          <Link href="/contact" className="underline underline-offset-2 hover:text-brand-navy">
            contact us
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
