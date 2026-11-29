import type { Metadata } from "next";
import { GsDashboardView } from "@/components/admin/GsDashboardView";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";

export const metadata: Metadata = {
  title: "Hostel Database · SMJV Youth Festival 2026",
  robots: {
    index: false,
    follow: false,
  },
};

export default function HostelDatabasePage() {
  return (
    <SectionErrorBoundary name="Hostel Database Page">
      <GsDashboardView />
    </SectionErrorBoundary>
  );
}
