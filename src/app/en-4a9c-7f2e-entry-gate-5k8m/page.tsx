import type { Metadata } from "next";
import { EntryDashboardClient } from "@/components/entry/EntryDashboardClient";

export const metadata: Metadata = {
  title: "Entry Gate Dashboard | SMJV Youth Festival 2026",
  robots: { index: false, follow: false },
};

export default function EntryGateDashboardPage() {
  return <EntryDashboardClient />;
}
