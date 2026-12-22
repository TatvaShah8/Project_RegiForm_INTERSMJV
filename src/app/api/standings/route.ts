import { NextResponse } from "next/server";
import type { DivisionScope } from "@/lib/admin-access";
import { getCricketTournamentHub } from "@/lib/cricket-stats";
import { getSportStandingsHub } from "@/lib/sport-standings";

export const dynamic = "force-dynamic";

const DIVISION_SPORTS: Record<DivisionScope, string[]> = {
  boys: [
    "FOOTBALL",
    "VOLLEYBALL",
    "PICKLE BALL",
    "BADMINTON",
    "TABLE TENNIS",
    "CARROM",
    "CHESS",
  ],
  girls: [
    "KHO-KHO",
    "TUG OF WAR",
    "THROW BALL",
    "PICKLE BALL",
    "BADMINTON",
    "TABLE TENNIS",
    "CARROM",
    "CHESS",
  ],
};

function sportNameToId(name: string): string {
  switch (name.toUpperCase()) {
    case "CRICKET":
      return "cricket";
    case "FOOTBALL":
      return "football";
    case "VOLLEYBALL":
      return "volleyball";
    case "PICKLE BALL":
      return "pickleball";
    case "BADMINTON":
      return "badminton";
    case "TABLE TENNIS":
      return "tt";
    case "CARROM":
      return "carrom";
    case "CHESS":
      return "chess";
    case "KHO-KHO":
      return "khokho";
    case "TUG OF WAR":
      return "tug";
    case "THROW BALL":
      return "throwball";
    default:
      return name.toLowerCase();
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const divParam = searchParams.get("division");
  const division: DivisionScope = divParam === "girls" ? "girls" : "boys";

  try {
    const [cricketHub, ...sportHubs] = await Promise.all([
      getCricketTournamentHub(division),
      ...DIVISION_SPORTS[division].map((sp) => getSportStandingsHub(division, sp)),
    ]);

    const sports: Record<
      string,
      Array<{
        group: "A" | "B";
        label: string;
        rows: Array<{
          team: string;
          played: number;
          won: number;
          lost: number;
          drawn: number;
          points: number;
        }>;
      }>
    > = {};

    sports.cricket = cricketHub.groups.map((g) => ({
      group: g.id,
      label: g.name,
      rows: g.rows.map((r) => ({
        team: r.team,
        played: r.played,
        won: r.won,
        lost: r.lost,
        drawn: r.tied + r.noResult,
        points: r.points,
      })),
    }));

    for (const hub of sportHubs) {
      if (!hub) continue;
      sports[sportNameToId(hub.sportName)] = hub.groups.map((g) => ({
        group: g.group,
        label: g.label,
        rows: g.rows.map((r) => ({
          team: r.team,
          played: r.played,
          won: r.won,
          lost: r.lost,
          drawn: r.drawn,
          points: r.points,
        })),
      }));
    }

    return NextResponse.json(
      { division, sports },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not load standings" },
      { status: 500 }
    );
  }
}
