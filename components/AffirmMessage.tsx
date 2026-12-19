"use client";

import { useEffect, useRef } from "react";

/** Stripe.js, at the release this account's API version belongs to. */
const STRIPE_JS_URL = "https://js.stripe.com/endive/stripe.js";

interface MessagingElement {
  mount(target: HTMLElement): void;
  unmount(): void;
}
interface StripeJs {
  elements(): { create(type: "paymentMethodMessaging", options: Record<string, unknown>): MessagingElement };
}
declare global {
  interface Window {
    Stripe?: (publishableKey: string) => StripeJs;
  }
}

let stripeJs: Promise<void> | null = null;

/** Loads Stripe.js once per visit, and only on pages that show this message. */
function loadStripeJs(): Promise<void> {
  if (window.Stripe) return Promise.resolve();
  stripeJs ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = STRIPE_JS_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      stripeJs = null;
      reject(new Error("Stripe.js did not load"));
    };
    document.head.appendChild(script);
  });
  return stripeJs;
}

/**
 * Affirm's pay-over-time message for an amount: under the price on a product page and
 * under the total in the cart. The
 * wording, the figures and the "learn more" window are Stripe's and Affirm's.
 * Shows nothing until Stripe has something to say, and nothing at all without
 * a publishable key, if Stripe.js is blocked, or if Affirm has no plan for the
 * amount: the page reads the same as it did before.
 */
export default function AffirmMessage({ amountCents, className }: { amountCents: number; className?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim();

  useEffect(() => {
    const target = holder.current;
    if (!publishableKey || !target) return;
    let element: MessagingElement | null = null;
    let cancelled = false;

    loadStripeJs()
      .then(() => {
        if (cancelled || !window.Stripe) return;
        element = window
          .Stripe(publishableKey)
          .elements()
          .create("paymentMethodMessaging", {
            amount: amountCents,
            currency: "USD",
            countryCode: "US",
            paymentMethodTypes: ["affirm"],
          });
        element.mount(target);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      element?.unmount();
    };
  }, [amountCents, publishableKey]);

  if (!publishableKey) return null;
  return <div ref={holder} className={className} />;
}
