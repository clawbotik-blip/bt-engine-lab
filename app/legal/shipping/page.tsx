import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { FREIGHT_NOTICE } from "@/lib/store-copy";

export const metadata: Metadata = {
  title: "Shipping",
  description: "How BT Engine Lab ships online orders, including freight for large equipment.",
};

export default function ShippingPage() {
  return (
    <LegalPage
      title="Shipping"
      sections={[
        {
          heading: "Where we ship",
          paragraphs: ["Online orders ship to addresses in the United States only. For delivery elsewhere, please request a quote."],
        },
        {
          heading: "Freight for large equipment",
          paragraphs: [
            FREIGHT_NOTICE,
            "Once your order is placed we obtain a carrier quote for your delivery address and send it to you as a separate invoice. Tell us about loading docks, lift-gate needs or delivery-hour limits so the quote is accurate.",
          ],
        },
        {
          heading: "Parcel shipments",
          paragraphs: ["Smaller items ship by parcel carrier at the rate shown at checkout."],
        },
        {
          heading: "Lead times",
          paragraphs: ["Lead times vary by product and are confirmed after you order. Contact us if you have a deadline."],
        },
      ]}
    />
  );
}
