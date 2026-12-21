import { BUSINESS, POLICY, howToReachUs } from "@/lib/business";
import { FREIGHT_NOTICE, PAYMENT_METHODS_NOTICE, SPLIT_PAYMENT_NOTICE, TAX_EXEMPT_NOTICE } from "@/lib/store-copy";

/**
 * The text of the store policies. They describe how checkout works today:
 * hosted Stripe Checkout, US-only shipping, freight invoiced after the order,
 * and quote-only items that cannot be bought online. Terms the owner sets
 * (return window, fees, timings) come from lib/business.ts.
 *
 * Not legal advice: have the Terms of Sale and Privacy Policy reviewed by a
 * lawyer before relying on them.
 */
export interface PolicySection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

const { legalName } = BUSINESS;
const reach = howToReachUs();
const restockingFee =
  POLICY.restockingFeePercent > 0
    ? `A restocking fee of ${POLICY.restockingFeePercent}% of the item price applies to returns that are not due to damage, a defect or our error.`
    : "We do not charge a restocking fee.";

export const returnsPolicy: PolicySection[] = [
  {
    heading: "Cancelling an order",
    paragraphs: [
      `You can cancel an order for a full refund at any time before it ships. To cancel, ${reach} and give your order number.`,
      FREIGHT_NOTICE,
      "Once an order has shipped it can no longer be cancelled. It can be returned under the terms below.",
    ],
  },
  {
    heading: "Returns",
    paragraphs: [
      `You may return an eligible item within ${POLICY.returnWindowDays} days of delivery. Returns need a return authorization (RMA) number from us before the item is sent back.`,
    ],
    bullets: [
      "The item must be unused, in the condition you received it, and in its original packaging with all accessories and documents.",
      `To start a return, ${reach}. Give your order number, the item and the reason. We reply with an RMA number and the return address.`,
      "Mark the RMA number on the outside of the package. Returns that arrive without one may be refused.",
      "You pay the return freight or shipping, and you are responsible for the item until it reaches us. If the return is due to damage, a defect or our error, we pay the return freight.",
      restockingFee,
      "Original shipping and freight charges are not refunded unless the return is due to damage, a defect or our error.",
    ],
  },
  {
    heading: "Items that cannot be returned",
    paragraphs: ["Unless they arrive damaged, defective or different from what you ordered, we cannot accept returns of:"],
    bullets: [
      "Special-order, custom-configured or non-stock items ordered for you.",
      "Consumables, reagents or sterile items that have been opened.",
      "Instruments that have been installed or used, or exposed to biological, chemical or radioactive material.",
      "Items returned without their original packaging or without an RMA number.",
    ],
  },
  {
    heading: "Damaged, defective or incorrect items",
    paragraphs: [
      `Inspect every delivery when it arrives. If a shipment is visibly damaged, note the damage on the carrier's delivery receipt before signing, and keep the packaging. Tell us within ${POLICY.damageReportBusinessDays} business days of delivery if an item is damaged, defective or not what you ordered.`,
      "We will arrange a repair, a replacement or a refund, and we cover the return freight. Problems that appear later are handled under the manufacturer's warranty; contact us and we will help you make the claim.",
    ],
  },
  {
    heading: "Refunds",
    paragraphs: [
      `We issue refunds within ${POLICY.refundBusinessDays} business days of confirming a cancellation or receiving and inspecting a return.`,
      "Refunds go back to the original payment method. A card refund usually appears on your statement within 5 to 10 business days after we issue it, depending on your bank. A refund for a US bank transfer (ACH) goes back to the same bank account and can take a few business days longer. A refund for an order paid with Affirm or Sunbit goes back to that provider, which adjusts or cancels your loan.",
      "If a refund is reduced, for example by a restocking fee, we tell you the amount and the reason before we issue it.",
    ],
  },
  {
    heading: "Questions",
    paragraphs: [`For help with a return or refund, ${reach}. Our hours are ${BUSINESS.hours}.`],
  },
];

export const shippingPolicy: PolicySection[] = [
  {
    heading: "Where we ship",
    paragraphs: [
      "Online orders ship to addresses in the United States only. For delivery anywhere else, please request a quote.",
    ],
  },
  {
    heading: "Freight shipments",
    paragraphs: [
      FREIGHT_NOTICE,
      "An item whose product page says it ships by freight goes by freight carrier. Freight is not charged at checkout. After you order, we get a carrier quote for your delivery address and send it to you as a separate invoice through Stripe, our payment processor. Your order ships once the freight invoice is paid.",
      "Tell us about loading docks, lift-gate needs, inside delivery or delivery-hour limits so the freight quote is accurate.",
    ],
  },
  {
    heading: "Parcel shipments",
    paragraphs: [
      "Unless its product page says it ships by freight, an item ships by parcel carrier at the flat rate shown at checkout.",
      "Some large items, such as floor-standing incubators, carry their own shipping charge for each unit instead of the flat rate. The product page states the amount, and it is added at checkout.",
    ],
  },
  {
    heading: "Lead times",
    paragraphs: [
      "Lead time depends on the product and on the manufacturer's stock. We confirm the expected ship date by email after you order. If you have a deadline, tell us before ordering and we will check availability first.",
      "If we cannot ship in the time we confirmed, we tell you, and you can cancel for a full refund.",
    ],
  },
  {
    heading: "Damaged or missing shipments",
    paragraphs: [
      `Inspect the delivery before the driver leaves. Note any damage or missing pieces on the carrier's delivery receipt, take photos, and keep all packaging. Report the problem to us within ${POLICY.damageReportBusinessDays} business days of delivery: ${reach}.`,
      "We file the claim with the carrier and arrange a repair, a replacement or a refund. Damage that is not noted on the delivery receipt is harder to claim, so please check carefully.",
    ],
  },
  {
    heading: "Questions",
    paragraphs: [`For a shipping question, ${reach}. Our hours are ${BUSINESS.hours}.`],
  },
];

export const termsOfSale: PolicySection[] = [
  {
    heading: "Who you are buying from",
    paragraphs: [
      `These terms apply to orders placed through this website with ${legalName}, ${BUSINESS.addressLines.join(", ")}. By placing an order you agree to these terms, our Shipping policy and our Returns & Refunds policy.`,
    ],
  },
  {
    heading: "Orders",
    paragraphs: [
      "Placing an order is an offer to buy. We may decline or cancel an order, for example if an item is unavailable or a price was listed in error, and we refund any amount already paid.",
      "Many products on this site are sold by quote only and cannot be bought online. A quote is valid for the period stated on it, and an order from a quote is subject to these terms unless the quote says otherwise.",
    ],
  },
  {
    heading: "Prices and tax",
    paragraphs: [
      "Prices are in US dollars (USD) and do not include sales tax or freight. Sales tax is calculated at checkout from the shipping address.",
      TAX_EXEMPT_NOTICE,
    ],
  },
  {
    heading: "Payment",
    paragraphs: [
      `${PAYMENT_METHODS_NOTICE} Payment is processed by Stripe; we do not see or store your full card number.`,
      // Said only while checkout really offers it, so the terms never promise more than the site does.
      ...(process.env.SPLIT_PAYMENT_ENABLED?.trim() === "true" ? [SPLIT_PAYMENT_NOTICE] : []),
      "Orders paid by bank transfer are processed once the payment clears, which usually takes a few business days. Freight for large equipment is invoiced separately after the order, as described in our Shipping policy.",
    ],
  },
  {
    heading: "Shipping, cancellation and returns",
    paragraphs: [
      "Delivery and freight are covered by our Shipping policy. Cancellations, returns and refunds are covered by our Returns & Refunds policy.",
    ],
  },
  {
    heading: "Warranty",
    paragraphs: [
      `Products are covered by the manufacturer's warranty, which passes through to you. ${legalName} is a reseller and does not give a separate warranty. We help you make a warranty claim with the manufacturer.`,
      "Except for the manufacturer's warranty, and to the extent the law allows, products are sold as is, without any other warranty, express or implied, including implied warranties of merchantability and fitness for a particular purpose.",
    ],
  },
  {
    heading: "Limitation of liability",
    paragraphs: [
      `To the extent the law allows, the liability of ${legalName} for any claim about a product or an order is limited to the amount you paid for that product. We are not liable for indirect, incidental, special or consequential losses, including lost profits, lost data, lost samples or interrupted research.`,
      "Nothing in these terms limits liability that cannot be limited by law.",
    ],
  },
  {
    heading: "Intended use",
    paragraphs: [
      "Products are intended for laboratory use by trained personnel. Unless the manufacturer's labeling states that a product is cleared for clinical or diagnostic use, it is sold for research use only and not for use in diagnostic or therapeutic procedures. You are responsible for using products safely and in line with the manufacturer's instructions and the law.",
    ],
  },
  {
    heading: "Export",
    paragraphs: [
      "Products may be subject to United States export control laws. You agree not to export or re-export a product, or pass it to anyone, in breach of those laws. Online orders ship within the United States only.",
    ],
  },
  {
    heading: "Governing law",
    paragraphs: [
      "These terms are governed by the laws of the State of California, without regard to its conflict-of-law rules. Any dispute is to be brought in the state or federal courts located in California.",
    ],
  },
  {
    heading: "Contact",
    paragraphs: [`For a question about these terms or an order, ${reach}.`],
  },
];

export const privacyPolicy: PolicySection[] = [
  {
    heading: "Who we are",
    paragraphs: [
      `This policy explains what ${legalName} ("we") collects through this website and how we use it. We sell laboratory equipment to businesses, institutions and researchers.`,
    ],
  },
  {
    heading: "What we collect",
    paragraphs: ["We collect only what you give us and what is needed to run the site:"],
    bullets: [
      "Quote requests and contact messages: your name, email address, phone number, organization, job title, the products you ask about, and anything you write in the message.",
      "Orders: your name, email address, phone number, billing and shipping addresses, the items ordered, and a tax ID if you provide one.",
      "Payment: card and bank details are entered on Stripe's checkout page and go to Stripe. We do not receive or store your full card number or bank account number. Stripe tells us whether the payment succeeded. If you pay with Apple Pay or Google Pay on that page, Apple or Google provides your saved card under its own privacy policy, and Google may use data from the payment page for its own analytics.",
      "Your cart: the items in your cart are saved in your browser's local storage so they are still there when you come back. This stays on your device.",
      "Server logs: like most websites, our hosting provider records technical details of each request, such as IP address, browser type and the page requested.",
    ],
  },
  {
    heading: "Cookies and analytics",
    paragraphs: [
      "This website does not use advertising cookies or third-party analytics. Stripe, our payment processor, runs its script on product pages and in the cart to show Affirm's pay-over-time message, and may set its own cookies there to provide that service and prevent fraud. When you go to checkout, Stripe sets its own cookies on its page to process the payment and prevent fraud.",
    ],
  },
  {
    heading: "How we use it",
    paragraphs: [
      "We use your information to answer quote requests and messages, process and deliver orders, send order, freight and invoice emails, handle returns and warranty claims, keep tax and accounting records, and prevent fraud. We do not use it for advertising.",
    ],
  },
  {
    heading: "Who we share it with",
    paragraphs: ["We do not sell your personal information and we do not share it for advertising. We pass it only to:"],
    bullets: [
      "Stripe, which processes payments, calculates sales tax and sends invoices.",
      "Carriers, and manufacturers or distributors when they ship an order or handle a warranty claim, so the order can be delivered and supported.",
      "Service providers that host this website, store order records and deliver our email and form messages.",
      "Authorities, when the law requires it.",
    ],
  },
  {
    heading: "How long we keep it",
    paragraphs: [
      "We keep order and invoice records for as long as tax and accounting rules require, and for the manufacturer's warranty period. We keep quote requests and messages for as long as needed to respond and to quote you again. You can ask us to delete them sooner.",
    ],
  },
  {
    heading: "Your rights, including California residents",
    paragraphs: [
      "You can ask us what personal information we hold about you, ask for a copy, ask us to correct it, or ask us to delete it. We will not treat you differently for making a request.",
      "If you live in California, the California Consumer Privacy Act (CCPA) gives you the right to know, the right to delete, the right to correct, and the right to opt out of the sale or sharing of personal information. We do not sell or share personal information as the CCPA defines those terms. We answer verified requests within 45 days.",
    ],
  },
  {
    heading: "Children",
    paragraphs: ["This website is for business and institutional buyers. It is not directed at children, and we do not knowingly collect information from anyone under 16."],
  },
  {
    heading: "Changes and contact",
    paragraphs: [
      "If we change this policy we post the new version here with a new date.",
      `For a privacy request or question, ${reach}, or write to ${legalName}, ${BUSINESS.addressLines.join(", ")}.`,
    ],
  },
];
