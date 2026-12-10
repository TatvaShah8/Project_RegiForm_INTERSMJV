import type { Metadata } from "next";
import { ScorerPortalClient } from "@/components/scorer/ScorerPortalClient";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";

export const metadata: Metadata = {
  title: "Match Scorer Portal · SMJV Youth Festival 2026",
  robots: {
    index: false,
    follow: false,
  },
};

export default function MatchScorerPage() {
  return (
    <SectionErrorBoundary name="Match Scorer Portal">
      <ScorerPortalClient />
    </SectionErrorBoundary>
  );
}
