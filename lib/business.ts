/**
 * Who the seller is and the policy terms the owner sets. Everything the site
 * says about the business reads from here, so it stays the same in the footer,
 * the policy pages and the cart.
 *
 * Lines marked [[OWNER: …]] are decisions for the owner. The values beside
 * them are suggestions and are what the site shows until they are changed.
 * These details must match the Stripe account (business name, support phone
 * and email, website).
 */
export const BUSINESS = {
  name: "BT Engine Lab",
  legalName: "BT Engine Lab LLC",
  // [[OWNER: this is a residential apartment address. Replace it with a business or suite address if you have one.]]
  addressLines: ["6200 Variel Ave, Apt 617", "Woodland Hills, CA 91367"],
  phoneDisplay: "(347) 777-3990",
  phoneHref: "tel:+13477773990",
  hours: "Monday – Friday, 9:00 AM – 6:00 PM PT",
  // [[OWNER: public support email address. None is shown on the site until this is set.]]
  supportEmail: null as string | null,
};

export const POLICY = {
  lastUpdated: "December 15, 2026",
  // [[OWNER: return window in days, counted from delivery. Suggested: 30.]]
  returnWindowDays: 30,
  // [[OWNER: restocking fee on non-defective returns. Suggested: 15, or 0 for none.]]
  restockingFeePercent: 15,
  // [[OWNER: business days to issue a refund after a return arrives or an order is cancelled. Suggested: 10.]]
  refundBusinessDays: 10,
  // [[OWNER: business days a buyer has to report shipping damage or a wrong item. Suggested: 5.]]
  damageReportBusinessDays: 5,
  // [[OWNER: name the parcel and freight carriers you use, if you want them listed in the Shipping policy.]]
  // [[OWNER: who pays return freight on non-defective returns. The Returns policy says the buyer.]]
  // [[OWNER: typical lead times, if you want numbers in the Shipping policy. It says lead times are confirmed after the order.]]
};

export const POLICY_LINKS = [
  { label: "Shipping", href: "/legal/shipping" },
  { label: "Returns & Refunds", href: "/legal/returns" },
  { label: "Terms of Sale", href: "/legal/terms-of-sale" },
  { label: "Privacy", href: "/legal/privacy" },
];

/** "call (347) 777-3990 or use the contact form", plus the email once one is set. */
export function howToReachUs(): string {
  const email = BUSINESS.supportEmail ? `, email ${BUSINESS.supportEmail}` : "";
  return `call ${BUSINESS.phoneDisplay}${email} or use the contact form on this site`;
}
