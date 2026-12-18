/**
 * Rules for paying one order with two credit cards. Shared by the cart form
 * and the checkout API, so the browser never offers a split the server refuses.
 * Amounts are cents of the items subtotal; tax and shipping are added by Stripe.
 */

/** The least either card may carry. */
export const SPLIT_MIN_PART_CENTS = 5000;

/** Whether an order is large enough to leave the minimum on both cards. */
export function splitOffered(subtotalCents: number): boolean {
  return subtotalCents >= SPLIT_MIN_PART_CENTS * 2;
}

export type SplitRejection = "not_offered" | "not_whole_cents" | "first_too_small" | "second_too_small";

export type SplitCheck =
  | { ok: true; firstCents: number; secondCents: number }
  | { ok: false; reason: SplitRejection };

/** Checks how much of the subtotal goes on the first card; the second card gets the rest. */
export function checkSplit(subtotalCents: number, firstCardCents: number): SplitCheck {
  if (!splitOffered(subtotalCents)) return { ok: false, reason: "not_offered" };
  if (!Number.isInteger(firstCardCents)) return { ok: false, reason: "not_whole_cents" };
  if (firstCardCents < SPLIT_MIN_PART_CENTS) return { ok: false, reason: "first_too_small" };
  const secondCents = subtotalCents - firstCardCents;
  if (secondCents < SPLIT_MIN_PART_CENTS) return { ok: false, reason: "second_too_small" };
  return { ok: true, firstCents: firstCardCents, secondCents };
}

export const SPLIT_REASON_MESSAGE: Record<SplitRejection, string> = {
  not_offered: "Orders under $100.00 can't be split across two cards.",
  not_whole_cents: "Enter an amount in dollars and cents, like 2500.00.",
  first_too_small: "The first card must carry at least $50.00.",
  second_too_small: "Leave at least $50.00 for the second card.",
};

const DOLLARS = /^\$?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;

/**
 * Reads an amount a buyer typed ("2,500", "$2500.00", "2500.5") as cents, or
 * null when it is not a plain dollar amount. Integer arithmetic only, so no
 * amount is ever off by a cent from floating-point rounding.
 */
export function dollarsToCents(input: string): number | null {
  const match = DOLLARS.exec(input.trim());
  if (!match) return null;
  const dollars = Number(match[1].replace(/,/g, ""));
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  const total = dollars * 100 + cents;
  return Number.isSafeInteger(total) ? total : null;
}
