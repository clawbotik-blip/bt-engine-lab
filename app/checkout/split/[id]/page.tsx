import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import CancelSplitButton from "./CancelSplitButton";
import { getDb } from "@/lib/server/db";
import { prismaSplitStore, type SplitRecord } from "@/lib/server/split-store";
import { formatCents } from "@/lib/purchasable";

export const metadata: Metadata = {
  title: "Finish your second payment",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

/** The split for this id, or null for an unknown id or when it cannot be read. */
async function loadSplit(id: string): Promise<SplitRecord | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  const db = getDb();
  if (!db) return null;
  try {
    return await prismaSplitStore(db).get(id);
  } catch {
    return null;
  }
}

/**
 * Where a buyer lands when they back out of payment 2 of a split order. Their
 * first card is on hold at this point, so the page offers the only two ways
 * forward: finish the second payment, or cancel and release the hold now.
 */
export default async function SplitCheckoutPage({ params }: Props) {
  const { id } = await params;
  const split = await loadSplit(id);

  if (split?.status === "paid" && split.part2SessionId) {
    redirect(`/checkout/success?session_id=${encodeURIComponent(split.part2SessionId)}`);
  }
  // A held first card always gets this page, even if payment 2 could not be
  // opened: it is the buyer's one place to try again or release the hold.
  if (!split || split.status !== "first_held" || !split.part1SessionId) {
    redirect("/checkout/cancel");
  }
  // Through the continue address rather than straight to Stripe, so a page
  // that has expired or was never opened is dealt with there.
  const resumeUrl = `/checkout/split/continue?session_id=${encodeURIComponent(split.part1SessionId)}`;

  return (
    <div className="pt-32 pb-24 flex flex-col items-center justify-center text-center px-6 min-h-[60vh]">
      <p className="eyebrow mb-4">Payment 2 of 2</p>
      <h1 className="text-3xl font-bold text-brand-navy mb-4">Your second payment isn&apos;t finished</h1>
      <p className="text-slate-500 mb-3 max-w-md">
        Nothing has been charged. Your first payment is on hold until you finish or cancel.
      </p>
      <p className="text-slate-500 mb-8 max-w-md">
        {formatCents(split.subtotal - split.firstCardCents)} plus sales tax is still to be paid with your second payment.
        If you do nothing, the hold on your first payment is released automatically within the hour.
      </p>
      <div className="flex flex-wrap justify-center gap-4 max-w-md">
        <a href={resumeUrl} className="btn-primary">
          Return to payment 2 of 2
        </a>
        <CancelSplitButton splitId={split.id} className="btn-outline disabled:opacity-60" />
        <Link href="/contact" className="basis-full text-sm text-slate-500 underline underline-offset-2 hover:text-brand-navy">
          Need help? Contact us
        </Link>
      </div>
    </div>
  );
}
