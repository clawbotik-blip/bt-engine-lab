import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { shippingPolicy } from "@/lib/policies";

export const metadata: Metadata = {
  title: "Shipping",
  description: "How BT Engine Lab LLC ships orders in the United States, including separately invoiced freight for large equipment.",
};

export default function ShippingPage() {
  return <LegalPage title="Shipping" sections={shippingPolicy} />;
}
