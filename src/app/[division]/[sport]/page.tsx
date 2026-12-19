import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isScoringEnabled } from "@/lib/match-scoring";
import { getSportStandingsHub } from "@/lib/sport-standings";
import { SportStandingsView } from "@/components/match/SportStandingsView";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";
import type { DivisionScope } from "@/lib/admin-access";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ division: string; sport: string }>;
}): Promise<Metadata> {
  const { division, sport } = await params;
  if (division !== "boys" && division !== "girls") {
    return { title: "Standings Not Found" };
  }
  const data = await getSportStandingsHub(division as DivisionScope, sport);
  if (!data) return { title: "Standings Not Found" };
  return {
    title: `${division === "boys" ? "Boys" : "Girls"} ${data.sportName} · Points Table & Fixtures`,
  };
}

export default async function SportStandingsPage({
  params,
}: {
  params: Promise<{ division: string; sport: string }>;
}) {
  if (!isScoringEnabled()) {
    notFound();
  }
  const { division, sport } = await params;
  if (division !== "boys" && division !== "girls") {
    notFound();
  }

  const data = await getSportStandingsHub(division as DivisionScope, sport);
  if (!data) {
    notFound();
  }

  return (
    <SectionErrorBoundary name="Sport Standings Hub">
      <SportStandingsView data={data} />
    </SectionErrorBoundary>
  );
}
