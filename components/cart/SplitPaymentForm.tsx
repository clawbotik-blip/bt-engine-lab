"use client";

import { useId, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { formatCents } from "@/lib/purchasable";
import { SPLIT_REASON_MESSAGE, checkSplit, dollarsToCents, splitOffered } from "@/lib/split";
import { SPLIT_PAYMENT_NOTICE } from "@/lib/store-copy";

const NOT_AN_AMOUNT = "Enter an amount in dollars, like 2500.00.";

/**
 * "Pay with two cards", under the cart's checkout button. The buyer says how
 * much of the items subtotal goes on the first card; the second card takes the
 * rest. Nothing here is trusted by the server, which re-checks the split
 * against the cart it prices itself.
 */
export default function SplitPaymentForm() {
  const { subtotal, hasFreight, splitEnabled, checkout, pending } = useCart();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [touched, setTouched] = useState(false);
  const inputId = useId();
  const errorId = useId();

  if (!splitEnabled || !splitOffered(subtotal)) return null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full text-center text-sm font-medium text-cyan-700 underline underline-offset-2 hover:text-brand-navy py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded"
      >
        Split into two payments
      </button>
    );
  }

  const cents = dollarsToCents(amount);
  const split = cents === null ? null : checkSplit(subtotal, cents);
  const error = cents === null ? NOT_AN_AMOUNT : split && !split.ok ? SPLIT_REASON_MESSAGE[split.reason] : null;
  const showError = touched && error !== null;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (split?.ok) void checkout({ firstCardCents: split.firstCents });
  }

  return (
    <form onSubmit={submit} className="rounded-lg border border-slate-200 p-4 space-y-3" noValidate>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-brand-navy">Split into two payments</h3>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-medium text-slate-500 underline underline-offset-2 hover:text-brand-navy"
        >
          Pay all at once
        </button>
      </div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={inputId} className="text-sm text-slate-600">
          First payment
        </label>
        <div className="relative w-36">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400" aria-hidden="true">
            $
          </span>
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setTouched(false);
            }}
            onBlur={() => setTouched(amount.trim() !== "")}
            aria-invalid={showError}
            aria-describedby={showError ? errorId : undefined}
            placeholder="0.00"
            className="w-full rounded-md border border-slate-200 py-2 pl-7 pr-3 text-right text-sm font-medium text-brand-navy tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          />
        </div>
      </div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-slate-600">Second payment</span>
        <span className="font-medium text-brand-navy tabular-nums" aria-live="polite">
          {split?.ok ? formatCents(split.secondCents) : "—"}
        </span>
      </div>
      <p className="text-xs text-slate-500">
        Sales tax is added to each payment.{hasFreight ? "" : " Shipping is added to the first."}
      </p>
      {showError && (
        <p id={errorId} role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full py-3 disabled:opacity-60 disabled:hover:translate-y-0">
        {pending ? "Starting checkout…" : "Continue to payment 1 of 2"}
      </button>
      <p className="text-xs text-slate-500">{SPLIT_PAYMENT_NOTICE}</p>
    </form>
  );
}
