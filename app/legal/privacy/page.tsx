import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { privacyPolicy } from "@/lib/policies";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What BT Engine Lab LLC collects through this website, how it is used, and your privacy rights.",
};

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" sections={privacyPolicy} />;
}
