import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMatchCenterData } from "@/lib/match-scoring-server";
import { isScoringEnabled } from "@/lib/match-scoring";
import { LiveMatchView } from "@/components/match/LiveMatchView";
import { MatchScoreSnapshot } from "@/components/match/MatchScoreSnapshot";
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
  if (!isScoringEnabled()) {
    notFound();
  }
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

  const href = `/${division}/${encodeURIComponent(sport)}/${encodeURIComponent(matchSlug)}`;
  return <LiveMatchView match={match} fallback={<MatchScoreSnapshot match={match} href={href} />} />;
}
