import type { Metadata } from "next";
import { CulturalEntryClient } from "@/components/entry/CulturalEntryClient";

export const metadata: Metadata = {
  title: "Cultural Program Entry | SMJV Youth Festival 2026",
  robots: { index: false, follow: false },
};

export default function CulturalEntryDashboardPage() {
  return <CulturalEntryClient />;
}
