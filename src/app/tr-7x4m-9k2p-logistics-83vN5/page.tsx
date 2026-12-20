import type { Metadata } from "next";
import { LogisticsDashboardClient } from "@/components/logistics/LogisticsDashboardClient";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";

export const metadata: Metadata = {
  title: "Transport & Accommodation Portal · SMJV Youth Festival 2026",
  robots: { index: false, follow: false },
};

export default function LogisticsPortalPage() {
  return (
    <SectionErrorBoundary name="Transport & Accommodation Portal">
      <LogisticsDashboardClient />
    </SectionErrorBoundary>
  );
}
