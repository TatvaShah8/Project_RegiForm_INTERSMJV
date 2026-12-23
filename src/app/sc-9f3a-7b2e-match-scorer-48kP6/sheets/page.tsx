import type { Metadata } from "next";
import { PhysicalScoreSheetsClient } from "@/components/scorer/PhysicalScoreSheetsClient";

export const metadata: Metadata = {
  title: "Physical Score Sheets | SMJV Youth Festival 2026",
  robots: { index: false, follow: false },
};

export default function PhysicalScoreSheetsPage() {
  return <PhysicalScoreSheetsClient />;
}
