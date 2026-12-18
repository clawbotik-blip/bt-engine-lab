"use client";

import { useState } from "react";

interface Props {
  splitId: string;
  className?: string;
}

/**
 * "Cancel this order" between the two payments of a split order. Releases the
 * hold on the first card, then shows the ordinary "checkout cancelled" page.
 * If the second card was approved in the meantime it reloads instead, and the
 * page takes the buyer to their confirmation.
 */
export default function CancelSplitButton({ splitId, className }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/checkout/split/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: splitId }),
      });
      const data: { cancelled?: unknown; error?: unknown } = await response.json().catch(() => ({}));
      if (response.ok && data.cancelled === true) {
        window.location.assign("/checkout/cancel");
        return;
      }
      if (response.ok && data.cancelled === false) {
        window.location.reload();
        return;
      }
      setError(typeof data.error === "string" ? data.error : "We couldn't cancel just now. Please try again.");
    } catch {
      setError("We couldn't cancel just now. Please try again.");
    }
    setPending(false);
  }

  return (
    <>
      <button type="button" onClick={() => void cancel()} disabled={pending} className={className}>
        {pending ? "Cancelling…" : "Cancel this order"}
      </button>
      {error && (
        <p role="alert" className="basis-full rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </>
  );
}
