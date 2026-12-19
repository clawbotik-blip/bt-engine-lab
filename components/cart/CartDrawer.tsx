"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import AffirmMessage from "@/components/AffirmMessage";
import { useCart } from "@/components/cart/CartProvider";
import SplitPaymentForm from "@/components/cart/SplitPaymentForm";
import { affirmCartAmount } from "@/lib/affirm-messaging";
import { MAX_QTY } from "@/lib/cart";
import { formatCents, getPurchasable } from "@/lib/purchasable";
import { CHECKOUT_AGREEMENT, FREIGHT_NOTICE, PAYMENT_METHODS_NOTICE, TAX_EXEMPT_NOTICE, TAX_NOTICE } from "@/lib/store-copy";

export default function CartDrawer() {
  const { lines, subtotal, shipping, hasFreight, isOpen, close, setQuantity, remove, checkout, error, pending } = useCart();
  const reduceMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const affirmAmount = affirmCartAmount({ subtotal, shipping, hasFreight });

  // While open: Escape closes, focus moves into the drawer and returns on close.
  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [isOpen, close]);

  const slide = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : {
        initial: { x: "100%" },
        animate: { x: 0 },
        exit: { x: "100%" },
        transition: { type: "spring" as const, stiffness: 300, damping: 30 },
      };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="cart-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm"
            onClick={close}
            aria-hidden="true"
          />
          <motion.div
            key="cart-drawer"
            ref={panelRef}
            tabIndex={-1}
            {...slide}
            className="fixed right-0 top-0 bottom-0 z-[70] w-full max-w-md bg-white shadow-xl flex flex-col focus:outline-none"
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
          >
            <div className="flex h-16 shrink-0 items-center justify-between px-6 border-b border-slate-100">
              <h2 className="font-bold text-brand-navy">Your Cart</h2>
              <button
                type="button"
                onClick={close}
                aria-label="Close cart"
                className="p-2 rounded-md text-slate-500 hover:text-brand-navy hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            {lines.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 text-center">
                <p className="text-slate-500">Your cart is empty</p>
                <Link href="/products" onClick={close} className="btn-outline text-sm">
                  Browse products
                </Link>
              </div>
            ) : (
              <>
                <ul className="flex-1 overflow-y-auto divide-y divide-slate-100 px-6" role="list">
                  {lines.map((line) => {
                    const item = getPurchasable(line.sku);
                    if (!item) return null;
                    return (
                      <li key={line.sku} className="py-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <Link
                              href={`/products/${item.productSlug}`}
                              onClick={close}
                              className="text-sm font-semibold text-brand-navy leading-snug hover:text-cyan-600 transition-colors"
                            >
                              {item.name}
                            </Link>
                            <p className="mt-1 text-xs text-slate-400">
                              SKU: <span className="font-mono">{item.sku}</span>
                              {item.mpn && (
                                <>
                                  {" · "}Mfr. part #: <span className="font-mono">{item.mpn}</span>
                                </>
                              )}
                              {" · "}
                              {formatCents(item.price)} each
                            </p>
                          </div>
                          <p className="shrink-0 text-sm font-semibold text-brand-navy tabular-nums">
                            {formatCents(item.price * line.quantity)}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-md border border-slate-200">
                            <button
                              type="button"
                              onClick={() => setQuantity(line.sku, line.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.mpn ?? item.sku}`}
                              className="h-10 w-10 text-slate-600 hover:bg-slate-50 rounded-l-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                            >
                              −
                            </button>
                            <span className="w-10 text-center text-sm font-medium text-brand-navy tabular-nums" aria-live="polite">
                              <span className="sr-only">Quantity </span>
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuantity(line.sku, line.quantity + 1)}
                              disabled={line.quantity >= MAX_QTY}
                              aria-label={`Increase quantity of ${item.mpn ?? item.sku}`}
                              className="h-10 w-10 text-slate-600 hover:bg-slate-50 rounded-r-md disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => remove(line.sku)}
                            aria-label={`Remove ${item.mpn ?? item.sku} from cart`}
                            className="text-xs font-medium text-slate-500 hover:text-brand-navy underline underline-offset-2 py-2"
                          >
                            Remove
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="shrink-0 border-t border-slate-100 px-6 py-5 space-y-3">
                  <dl className="space-y-1.5 text-sm">
                    <div className="flex items-baseline justify-between">
                      <dt className="text-slate-600">Subtotal</dt>
                      <dd className="font-medium text-brand-navy tabular-nums">{formatCents(subtotal)}</dd>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <dt className="text-slate-600">Shipping</dt>
                      <dd className="font-medium text-brand-navy tabular-nums">
                        {hasFreight ? "Billed separately" : formatCents(shipping)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-slate-100 pt-2">
                      <dt className="font-medium text-slate-600">Total before tax (USD)</dt>
                      <dd className="text-lg font-bold text-brand-navy tabular-nums">
                        {formatCents(hasFreight ? subtotal : subtotal + shipping)}
                      </dd>
                    </div>
                  </dl>
                  {affirmAmount !== null && <AffirmMessage amountCents={affirmAmount} className="min-h-[45px]" />}
                  <p className="text-xs text-slate-500">{TAX_NOTICE}</p>
                  {hasFreight && <p className="text-xs text-slate-500">{FREIGHT_NOTICE}</p>}
                  {error && (
                    <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                      {error}{" "}
                      <Link href="/request-quote" onClick={close} className="font-semibold underline underline-offset-2">
                        Request a quote
                      </Link>
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void checkout()}
                    disabled={pending}
                    className="btn-primary w-full py-3 disabled:opacity-60 disabled:hover:translate-y-0"
                  >
                    {pending ? "Starting checkout…" : "Checkout"}
                  </button>
                  <SplitPaymentForm />
                  <p className="text-xs text-slate-500">
                    {CHECKOUT_AGREEMENT}{" "}
                    <Link href="/legal/terms-of-sale" onClick={close} className="underline underline-offset-2 hover:text-brand-navy">
                      Terms of Sale
                    </Link>
                    ,{" "}
                    <Link href="/legal/returns" onClick={close} className="underline underline-offset-2 hover:text-brand-navy">
                      Returns &amp; Refunds policy
                    </Link>{" "}
                    and{" "}
                    <Link href="/legal/shipping" onClick={close} className="underline underline-offset-2 hover:text-brand-navy">
                      Shipping policy
                    </Link>
                    . {PAYMENT_METHODS_NOTICE}
                  </p>
                  <p className="text-xs text-slate-500 text-center">
                    <Link href="/request-quote" onClick={close} className="underline underline-offset-2 hover:text-brand-navy">
                      {TAX_EXEMPT_NOTICE}
                    </Link>
                  </p>
                </div>
              </>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
