import type { Metadata } from "next";
import Link from "next/link";
import OpenCartButton from "@/components/cart/OpenCartButton";

export const metadata: Metadata = {
  title: "Checkout cancelled",
  robots: { index: false, follow: false },
};

export default function CheckoutCancelPage() {
  return (
    <div className="pt-32 pb-24 flex flex-col items-center justify-center text-center px-6 min-h-[60vh]">
      <p className="eyebrow mb-4">Checkout</p>
      <h1 className="text-3xl font-bold text-brand-navy mb-4">Checkout cancelled</h1>
      <p className="text-slate-500 mb-8 max-w-md">
        Nothing was charged and your cart is saved. You can pick up where you left off, or ask us for a quote instead.
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        <OpenCartButton className="btn-primary">Back to cart</OpenCartButton>
        <Link href="/products" className="btn-outline">
          Keep browsing
        </Link>
        <Link href="/request-quote" className="btn-outline">
          Request a Quote
        </Link>
      </div>
    </div>
  );
}
