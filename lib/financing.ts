/**
 * Ways to pay over time, and the link that asks us about financing.
 *
 * Equipment financing has no lender behind it yet, so this copy quotes no
 * lease payment or rate and promises no approval: a buyer asks, and we reply
 * with options. tests/financing.test.ts holds the copy to that.
 */

export interface FinancingOption {
  id: "affirm" | "split" | "equipment" | "invoice";
  title: string;
  summary: string;
  detail: string;
}

export const FINANCING_OPTIONS: FinancingOption[] = [
  {
    id: "affirm",
    title: "Pay over time with Affirm",
    summary: "Monthly payments on eligible online orders.",
    detail:
      "Choose Affirm on the payment page at checkout. Affirm shows your plans and makes its decision there, and eligibility is up to Affirm. Look for the Affirm line under a product's price for an estimate. Sunbit monthly payments are also offered on the payment page for eligible orders, and eligibility is up to Sunbit.",
  },
  {
    id: "split",
    title: "Split an order into two payments",
    summary: "Two credit cards, or a card and Affirm.",
    detail:
      "In your cart, choose Split into two payments and set the first amount. Neither payment is charged unless both are approved.",
  },
  {
    id: "equipment",
    title: "Equipment financing and leasing",
    summary: "For larger purchases by labs, clinics, schools and businesses.",
    detail:
      "Tell us what you would like to buy and that you are interested in financing. We reply within one business day with the options available for your order. Any financing is subject to review and approval by the finance provider.",
  },
  {
    id: "invoice",
    title: "Purchase orders and invoices",
    summary: "For institutions that buy on a purchase order.",
    detail:
      "Request a quote, then send your purchase order. We invoice the order and you can pay by US bank transfer (ACH) or card.",
  },
];

/** Under the buttons on a product page. */
export const FINANCING_PRODUCT_NOTICE = "Need financing or a lease?";
export const FINANCING_PRODUCT_LINK = "Ask about financing";

/** The tick box on the quote form. */
export const FINANCING_CHECKBOX_LABEL = "I'm interested in financing or leasing this purchase";

/** The quote form, with the financing box ticked and the product filled in when one is given. */
export function financingQuoteHref(product?: { name: string; sku: string }): string {
  const params = new URLSearchParams();
  if (product) {
    params.set("product", product.name);
    params.set("sku", product.sku);
  }
  params.set("financing", "1");
  return `/request-quote?${params.toString()}`;
}

/** Reads the `financing` query value written by financingQuoteHref. */
export function wantsFinancing(value: string | null): boolean {
  return value === "1";
}
