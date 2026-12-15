import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { FREIGHT_NOTICE } from "@/lib/store-copy";

export const metadata: Metadata = {
  title: "Returns & Refunds",
  description: "Cancellation, return and refund terms for online orders with BT Engine Lab.",
};

export default function ReturnsPage() {
  return (
    <LegalPage
      title="Returns & Refunds"
      sections={[
        {
          heading: "Cancelling before shipment",
          paragraphs: [
            FREIGHT_NOTICE,
            "To cancel an order that has not shipped, contact us with your order number. Refunds go back to the original payment method.",
          ],
        },
        {
          heading: "Returns after delivery",
          paragraphs: [
            "Return terms for delivered equipment and consumables (time limits, condition, restocking and return freight) are to be added here before launch. Until then, contact us and we will work it out with you.",
          ],
        },
        {
          heading: "Damaged or incorrect items",
          paragraphs: [
            "Inspect deliveries on arrival and note any damage with the carrier. Tell us promptly about damaged or incorrect items so we can arrange a replacement or refund.",
          ],
        },
      ]}
    />
  );
}
