import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMatchCenterData } from "@/lib/match-scoring-server";
import { isScoringEnabled } from "@/lib/match-scoring";
import { CricketMatchView } from "@/components/match/CricketMatchView";
import { ChessMatchView } from "@/components/match/ChessMatchView";
import { TugOfWarMatchView } from "@/components/match/TugOfWarMatchView";
import { CarromMatchView } from "@/components/match/CarromMatchView";
import { FootballMatchView } from "@/components/match/FootballMatchView";
import { PickleballMatchView } from "@/components/match/PickleballMatchView";
import { ThrowballMatchView } from "@/components/match/ThrowballMatchView";
import { RacketMatchView } from "@/components/match/RacketMatchView";
import { VolleyballMatchView } from "@/components/match/VolleyballMatchView";
import { KhoKhoMatchView } from "@/components/match/KhoKhoMatchView";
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

  const upperSport = match.sport.trim().toUpperCase();
  const isChess = upperSport === "CHESS";
  const isTugOfWar = upperSport === "TUG OF WAR";
  const isCarrom = upperSport === "CARROM";
  const isFootball = upperSport === "FOOTBALL";
  const isPickleball = upperSport === "PICKLE BALL";
  const isThrowball = upperSport === "THROW BALL";
  const isTableTennis = upperSport === "TABLE TENNIS";
  const isBadminton = upperSport === "BADMINTON";
  const isVolleyball = upperSport === "VOLLEYBALL";
  const isKhoKho = upperSport === "KHO-KHO" || upperSport === "KHO KHO";

  return (
    <SectionErrorBoundary name="Match Center Page">
      {isChess ? (
        <ChessMatchView initialMatch={match} />
      ) : isTugOfWar ? (
        <TugOfWarMatchView initialMatch={match} />
      ) : isCarrom ? (
        <CarromMatchView initialMatch={match} />
      ) : isFootball ? (
        <FootballMatchView initialMatch={match} />
      ) : isPickleball ? (
        <PickleballMatchView initialMatch={match} />
      ) : isThrowball ? (
        <ThrowballMatchView initialMatch={match} />
      ) : isTableTennis ? (
        <RacketMatchView sportKey="TABLE TENNIS" initialMatch={match} />
      ) : isBadminton ? (
        <RacketMatchView sportKey="BADMINTON" initialMatch={match} />
      ) : isVolleyball ? (
        <VolleyballMatchView initialMatch={match} />
      ) : isKhoKho ? (
        <KhoKhoMatchView initialMatch={match} />
      ) : (
        <CricketMatchView initialMatch={match} />
      )}
    </SectionErrorBoundary>
  );
}
