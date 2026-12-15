import "server-only";
import Stripe from "stripe";

let client: Stripe | null | undefined;

/**
 * The Stripe client, or null when STRIPE_SECRET_KEY is not set. The site has
 * to build and run without Stripe configured, so callers handle null.
 */
export function getStripe(): Stripe | null {
  if (client === undefined) {
    const key = process.env.STRIPE_SECRET_KEY?.trim();
    client = key ? new Stripe(key) : null;
  }
  return client;
}
