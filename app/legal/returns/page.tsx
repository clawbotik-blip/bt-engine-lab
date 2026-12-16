import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { returnsPolicy } from "@/lib/policies";

export const metadata: Metadata = {
  title: "Returns & Refunds",
  description: "Cancellation, return and refund terms for orders placed with BT Engine Lab LLC.",
};

export default function ReturnsPage() {
  return <LegalPage title="Returns & Refunds" sections={returnsPolicy} />;
}
