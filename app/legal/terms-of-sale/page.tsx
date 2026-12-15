import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { TAX_EXEMPT_NOTICE } from "@/lib/store-copy";

export const metadata: Metadata = {
  title: "Terms of Sale",
  description: "Terms that apply to orders placed online with BT Engine Lab LLC.",
};

export default function TermsOfSalePage() {
  return (
    <LegalPage
      title="Terms of Sale"
      sections={[
        {
          heading: "Orders",
          paragraphs: [
            "These terms apply to orders placed through this website with BT Engine Lab LLC. Placing an order is an offer to buy; we may decline or cancel an order, for example if an item is unavailable or a price was listed in error, and will refund any amount already paid.",
          ],
        },
        {
          heading: "Prices and tax",
          paragraphs: [
            "Prices are listed in US dollars and do not include sales tax or freight. Sales tax is calculated at checkout from the shipping address.",
            TAX_EXEMPT_NOTICE,
          ],
        },
        {
          heading: "Payment",
          paragraphs: [
            "Payment is taken by card or US bank transfer (ACH) through Stripe. Orders paid by bank transfer are processed once the payment clears, which usually takes a few business days.",
          ],
        },
        {
          heading: "Shipping and returns",
          paragraphs: [
            "Delivery and freight are covered by our Shipping policy. Cancellations and returns are covered by our Returns & Refunds policy.",
          ],
        },
        {
          heading: "Warranty and liability",
          paragraphs: [
            "Products carry the manufacturer's warranty. Further warranty and liability terms are to be added here before launch.",
          ],
        },
      ]}
    />
  );
}
