import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isScoringEnabled } from "@/lib/match-scoring";
import { getCricketTournamentHub } from "@/lib/cricket-stats";
import { CricketTournamentHubView } from "@/components/match/CricketTournamentHubView";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";
import type { DivisionScope } from "@/lib/admin-access";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ division: string }>;
}): Promise<Metadata> {
  const { division } = await params;
  if (division !== "boys" && division !== "girls") {
    return { title: "Not Found" };
  }
  return {
    title: `${division === "boys" ? "Boys" : "Girls"} Cricket Points Table & Stats · SMJV 2026`,
  };
}

export default async function CricketTournamentHubPage({
  params,
}: {
  params: Promise<{ division: string }>;
}) {
  if (!isScoringEnabled()) {
    notFound();
  }
  const { division } = await params;
  if (division !== "boys" && division !== "girls") {
    notFound();
  }

  const data = await getCricketTournamentHub(division as DivisionScope);

  return (
    <SectionErrorBoundary name="Cricket Tournament Hub">
      <CricketTournamentHubView data={data} />
    </SectionErrorBoundary>
  );
}
