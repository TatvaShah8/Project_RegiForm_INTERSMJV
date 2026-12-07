import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMatchCenterData } from "@/lib/match-scoring-server";
import { CricketMatchView } from "@/components/match/CricketMatchView";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";
import type { DivisionScope } from "@/lib/admin-access";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ division: string; sport: string; matchSlug: string }>;
}): Promise<Metadata> {
  const { division, sport, matchSlug } = await params;
  if (division !== "boys" && division !== "girls") {
    return { title: "Match Not Found" };
  }
  const match = await getMatchCenterData(
    division as DivisionScope,
    sport,
    matchSlug
  );
  if (!match) return { title: "Match Not Found" };
  return {
    title: `${match.team1Name} vs ${match.team2Name} · ${match.sport} Match ${match.matchNo}`,
  };
}

export default async function MatchCenterPage({
  params,
}: {
  params: Promise<{ division: string; sport: string; matchSlug: string }>;
}) {
  const { division, sport, matchSlug } = await params;
  if (division !== "boys" && division !== "girls") {
    notFound();
  }

  const match = await getMatchCenterData(
    division as DivisionScope,
    sport,
    matchSlug
  );
  if (!match) {
    notFound();
  }

  return (
    <SectionErrorBoundary name="Match Center Page">
      <CricketMatchView initialMatch={match} />
    </SectionErrorBoundary>
  );
}
