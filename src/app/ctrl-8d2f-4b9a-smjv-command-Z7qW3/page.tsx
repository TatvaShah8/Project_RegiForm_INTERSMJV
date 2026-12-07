import type { Metadata } from "next";
import { BackendCommandDashboard } from "@/components/admin/BackendCommandDashboard";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";

export const metadata: Metadata = {
  title: "Command Dashboard · SMJV Youth Festival 2026",
  robots: {
    index: false,
    follow: false,
  },
};

export default function BackendCommandPage() {
  return (
    <SectionErrorBoundary name="SMJV Backend Command Dashboard">
      <BackendCommandDashboard />
    </SectionErrorBoundary>
  );
}
