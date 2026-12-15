import type { Metadata } from "next";
import Link from "next/link";
import type Stripe from "stripe";
import ClearCart from "./ClearCart";
import { getStripe } from "@/lib/server/stripe";
import { formatCents } from "@/lib/purchasable";
import { FREIGHT_NOTICE, FREIGHT_SHIPPING_OPTION_NAME } from "@/lib/store-copy";

export const metadata: Metadata = {
  title: "Order received",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{ session_id?: string | string[] }>;
}

/** The completed Checkout session for this id, or null for anything else. */
async function loadCompletedSession(sessionId: unknown): Promise<Stripe.Checkout.Session | null> {
  if (typeof sessionId !== "string" || !/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return null;
  const stripe = getStripe();
  if (!stripe) return null;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["line_items"] });
    return session.status === "complete" ? session : null;
  } catch {
    return null; // unknown id, or Stripe unreachable
  }
}

export default async function CheckoutSuccessPage({ searchParams }: Props) {
  const { session_id } = await searchParams;
  const session = await loadCompletedSession(session_id);

  if (!session) {
    return (
      <div className="pt-32 pb-24 flex flex-col items-center justify-center text-center px-6 min-h-[60vh]">
        <p className="eyebrow mb-4">Checkout</p>
        <h1 className="text-3xl font-bold text-brand-navy mb-4">We couldn&apos;t find that order</h1>
        <p className="text-slate-500 mb-8 max-w-md">
          If you completed a payment, your receipt is on its way by email. If anything looks wrong, contact us and
          we&apos;ll sort it out.
        </p>
        <div className="flex flex-wrap justify-center gap-4">
          <Link href="/contact" className="btn-primary">
            Contact us
          </Link>
          <Link href="/products" className="btn-outline">
            Browse products
          </Link>
        </div>
      </div>
    );
  }

  const paid = session.payment_status !== "unpaid";
  const hasFreight = session.metadata?.hasFreight === "true";
  const email = session.customer_details?.email;
  const items = session.line_items?.data ?? [];
  const rows: [string, string][] = [
    ["Subtotal", formatCents(session.amount_subtotal ?? 0)],
    ["Shipping", hasFreight ? FREIGHT_SHIPPING_OPTION_NAME : formatCents(session.total_details?.amount_shipping ?? 0)],
    ["Sales tax", formatCents(session.total_details?.amount_tax ?? 0)],
  ];

  return (
    <div className="pt-28 pb-24 px-6">
      <ClearCart />
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow mb-3">{paid ? "Order confirmed" : "Order received"}</p>
        <h1 className="text-3xl font-bold text-brand-navy mb-4">Thank you for your order</h1>
        <p className="text-slate-600 mb-8">
          {paid
            ? "Your payment went through."
            : "Payment processing — bank transfers take a few business days. We'll start on your order as soon as it clears."}
          {email ? ` A receipt is on its way to ${email}.` : ""}
        </p>

        <div className="rounded-xl border border-slate-100 overflow-hidden">
          <ul className="divide-y divide-slate-100" role="list">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-6 px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-brand-navy">{item.description}</p>
                  <p className="text-xs text-slate-400 mt-1">Quantity {item.quantity ?? 1}</p>
                </div>
                <p className="shrink-0 text-sm font-medium text-brand-navy tabular-nums">
                  {formatCents(item.amount_subtotal)}
                </p>
              </li>
            ))}
          </ul>
          <dl className="bg-brand-light px-5 py-4 space-y-2 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-slate-700 tabular-nums text-right">{value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-6 border-t border-slate-200 pt-2 text-base font-bold text-brand-navy">
              <dt>{paid ? "Total paid" : "Total"}</dt>
              <dd className="tabular-nums">{formatCents(session.amount_total ?? 0)}</dd>
            </div>
          </dl>
        </div>

        {hasFreight && <p className="mt-6 text-sm text-slate-600">{FREIGHT_NOTICE}</p>}

        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/products" className="btn-primary">
            Continue browsing
          </Link>
          <Link href="/contact" className="btn-outline">
            Contact us
          </Link>
        </div>
      </div>
    </div>
  );
}
