import type { Metadata } from "next";
import Link from "next/link";
import type Stripe from "stripe";
import ClearCart from "./ClearCart";
import { getDb } from "@/lib/server/db";
import { prismaSplitStore, type SplitStatus } from "@/lib/server/split-store";
import { splitConfirmation } from "@/lib/split";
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

interface Summary {
  items: { key: string; description: string; quantity: number; amount: number }[];
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
}

function summaryOf(session: Stripe.Checkout.Session): Summary {
  return {
    items: (session.line_items?.data ?? []).map((item) => ({
      key: item.id,
      description: item.description ?? "",
      quantity: item.quantity ?? 1,
      amount: item.amount_subtotal,
    })),
    subtotal: session.amount_subtotal ?? 0,
    shipping: session.total_details?.amount_shipping ?? 0,
    tax: session.total_details?.amount_tax ?? 0,
    total: session.amount_total ?? 0,
  };
}

/**
 * For the second payment of an order split across two cards: the whole order,
 * not just this card's half. The session Stripe returns the buyer with only
 * knows its own share, so the items come from the split's record and the
 * totals are the two payments added together, with the split's state: an
 * approved second card is not an order until both are charged, and the split
 * may have been cancelled. Null if it cannot be read, in which case the page
 * confirms nothing rather than guess.
 */
async function loadSplit(second: Stripe.Checkout.Session): Promise<{ status: SplitStatus; summary: Summary } | null> {
  const splitId = second.metadata?.split;
  const stripe = getStripe();
  const db = getDb();
  if (!splitId || !stripe || !db) return null;
  try {
    const split = await prismaSplitStore(db).get(splitId);
    if (!split?.part1SessionId || split.part2SessionId !== second.id) return null;
    const first = await stripe.checkout.sessions.retrieve(split.part1SessionId);
    const both = (pick: (s: Stripe.Checkout.Session) => number | null | undefined) => (pick(first) ?? 0) + (pick(second) ?? 0);
    const summary: Summary = {
      items: split.items.map((item) => ({
        key: item.sku || item.name,
        description: item.name,
        quantity: item.quantity,
        amount: item.unitAmount * item.quantity,
      })),
      subtotal: both((s) => s.amount_subtotal),
      shipping: both((s) => s.total_details?.amount_shipping),
      tax: both((s) => s.total_details?.amount_tax),
      total: both((s) => s.amount_total),
    };
    return { status: split.status, summary };
  } catch {
    return null;
  }
}

export default async function CheckoutSuccessPage({ searchParams }: Props) {
  const { session_id } = await searchParams;
  const loaded = await loadCompletedSession(session_id);
  // Only the second payment of a split confirms an order; the first alone does not.
  const session = loaded?.metadata?.split && loaded.metadata.part !== "2" ? null : loaded;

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

  const isSplit = Boolean(session.metadata?.split);
  // A split's cards are approved and held here and charged moments later by
  // the webhook, so what the page may say comes from the split's own state.
  const split = isSplit ? await loadSplit(session) : null;
  const wording = isSplit ? splitConfirmation(split?.status ?? null) : null;
  if (wording && !wording.confirmed) {
    return (
      <div className="pt-32 pb-24 flex flex-col items-center justify-center text-center px-6 min-h-[60vh]">
        <p className="eyebrow mb-4">{wording.eyebrow}</p>
        <h1 className="text-3xl font-bold text-brand-navy mb-4">{wording.heading}</h1>
        <p className="text-slate-500 mb-8 max-w-md">{wording.message}</p>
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

  const paid = wording ? split?.status === "paid" : session.payment_status !== "unpaid";
  const hasFreight = session.metadata?.hasFreight === "true";
  const email = session.customer_details?.email;
  const summary = isSplit ? (split?.summary ?? null) : summaryOf(session);
  const items = summary?.items ?? [];
  const rows: [string, string][] = summary
    ? [
        ["Subtotal", formatCents(summary.subtotal)],
        ["Shipping", hasFreight ? FREIGHT_SHIPPING_OPTION_NAME : formatCents(summary.shipping)],
        ["Sales tax", formatCents(summary.tax)],
        ...(isSplit ? ([["Payment", "Split into two payments"]] as [string, string][]) : []),
      ]
    : [];

  return (
    <div className="pt-28 pb-24 px-6">
      <ClearCart />
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow mb-3">{paid ? "Order confirmed" : "Order received"}</p>
        <h1 className="text-3xl font-bold text-brand-navy mb-4">Thank you for your order</h1>
        <p className="text-slate-600 mb-8">
          {wording
            ? wording.message
            : paid
              ? "Your payment went through."
              : "Payment processing — bank transfers take a few business days. We'll start on your order as soon as it clears."}
          {email && (!wording || paid) ? ` A receipt is on its way to ${email}.` : ""}
        </p>

        {summary && (
        <div className="rounded-xl border border-slate-100 overflow-hidden">
          <ul className="divide-y divide-slate-100" role="list">
            {items.map((item) => (
              <li key={item.key} className="flex items-start justify-between gap-6 px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-brand-navy">{item.description}</p>
                  <p className="text-xs text-slate-400 mt-1">Quantity {item.quantity}</p>
                </div>
                <p className="shrink-0 text-sm font-medium text-brand-navy tabular-nums">
                  {formatCents(item.amount)}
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
              <dd className="tabular-nums">{formatCents(summary.total)}</dd>
            </div>
          </dl>
        </div>
        )}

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
