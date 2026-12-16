import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { termsOfSale } from "@/lib/policies";

export const metadata: Metadata = {
  title: "Terms of Sale",
  description: "Terms that apply to orders placed online with BT Engine Lab LLC.",
};

export default function TermsOfSalePage() {
  return <LegalPage title="Terms of Sale" sections={termsOfSale} />;
}
