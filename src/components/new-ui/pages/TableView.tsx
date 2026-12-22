"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORY_SPORTS, type Category, type SportId } from "@/data/new-ui/schedule.js";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import { HOST_TEAM } from "@/data/new-ui/teams";
import { useAppState } from "@/components/new-ui/useAppState";
import { CategoryNotice, TeamCircle } from "@/components/new-ui/MatchComponents";

interface StandingsRow {
  team: string;
  played: number;
  won: number;
  lost: number;
  drawn: number;
  points: number;
}

interface GroupPool {
  label: string;
  rows: StandingsRow[];
}

const SPORT_ROUTE_SLUG: Record<SportId, string> = {
  cricket: "cricket",
  football: "football",
  volleyball: "volleyball",
  pickleball: "pickle-ball",
  badminton: "badminton",
  tt: "table-tennis",
  carrom: "carrom",
  chess: "chess",
  khokho: "kho-kho",
  tug: "tug-of-war",
  throwball: "throw-ball",
};

/**
 * Official Group A & Group B team distribution from
 * "INTER-SMJV 2026 — BOYS TEAM GROUPS" & "GIRLS TEAM GROUPS".
 */
const OFFICIAL_GROUPS: Record<Category, Partial<Record<SportId, Array<{ label: string; teams: string[] }>>>> = {
  boys: {
    cricket: [
      { label: "Group A", teams: ["Ahmedabad", "Vadodara", "VVN", "Bhavnagar"] },
      { label: "Group B", teams: ["Andheri", "Sandhurst", "Pune"] },
    ],
    football: [
      { label: "Group A", teams: ["Bhavnagar", "Andheri", "VVN", "Pune"] },
      { label: "Group B", teams: ["Vadodara", "Sandhurst", "Ahmedabad"] },
    ],
    volleyball: [
      { label: "Group A", teams: ["Sandhurst", "Ahmedabad", "Vadodara", "Pune"] },
      { label: "Group B", teams: ["Bhavnagar", "VVN", "Andheri"] },
    ],
    pickleball: [
      { label: "Group A", teams: ["Pune", "Vadodara", "VVN", "Sandhurst"] },
      { label: "Group B", teams: ["Andheri", "Ahmedabad", "Bhavnagar"] },
    ],
    badminton: [
      { label: "Group A", teams: ["VVN", "Pune", "Vadodara", "Sandhurst"] },
      { label: "Group B", teams: ["Andheri", "Ahmedabad", "Bhavnagar"] },
    ],
    tt: [
      { label: "Group A", teams: ["Ahmedabad", "VVN", "Bhavnagar", "Vadodara"] },
      { label: "Group B", teams: ["Andheri", "Pune", "Sandhurst"] },
    ],
    carrom: [
      { label: "Group A", teams: ["Sandhurst", "Ahmedabad", "Vadodara", "Pune"] },
      { label: "Group B", teams: ["VVN", "Bhavnagar", "Andheri"] },
    ],
    chess: [
      { label: "Group A", teams: ["Bhavnagar", "Andheri", "VVN", "Pune"] },
      { label: "Group B", teams: ["Vadodara", "Sandhurst", "Ahmedabad"] },
    ],
  },
  girls: {
    cricket: [
      { label: "Group A", teams: ["Vadodara", "Surat", "Pune"] },
      { label: "Group B", teams: ["Ahmedabad", "VVN"] },
    ],
    khokho: [
      { label: "Group A", teams: ["Pune", "Surat", "Ahmedabad"] },
      { label: "Group B", teams: ["Vadodara", "VVN"] },
    ],
    tug: [
      { label: "Group A", teams: ["VVN", "Vadodara", "Ahmedabad"] },
      { label: "Group B", teams: ["Surat", "Pune"] },
    ],
    throwball: [
      { label: "Group A", teams: ["Surat", "Pune", "VVN"] },
      { label: "Group B", teams: ["Vadodara", "Ahmedabad"] },
    ],
    pickleball: [
      { label: "Group A", teams: ["Pune", "Surat", "Ahmedabad"] },
      { label: "Group B", teams: ["Vadodara", "VVN"] },
    ],
    badminton: [
      { label: "Group A", teams: ["Vadodara", "Pune", "VVN"] },
      { label: "Group B", teams: ["Ahmedabad", "Surat"] },
    ],
    tt: [
      { label: "Group A", teams: ["Vadodara", "Surat", "Pune"] },
      { label: "Group B", teams: ["VVN", "Ahmedabad"] },
    ],
    carrom: [
      { label: "Group A", teams: ["Surat", "VVN", "Ahmedabad"] },
      { label: "Group B", teams: ["Pune", "Vadodara"] },
    ],
    chess: [
      { label: "Group A", teams: ["Ahmedabad", "Surat", "VVN"] },
      { label: "Group B", teams: ["Pune", "Vadodara"] },
    ],
  },
};

function shortenTeamDisplay(fullName: string): string {
  const low = fullName.toLowerCase();
  if (low.includes("vadodara")) return "Vadodara";
  if (low.includes("ahmedabad")) return "Ahmedabad";
  if (low.includes("vvn")) return "VVN";
  if (low.includes("pune")) return "Pune";
  if (low.includes("surat") || low.includes("surtified")) return "Surat";
  if (low.includes("bhavnagar")) return "Bhavnagar";
  if (low.includes("andheri")) return "Andheri";
  if (low.includes("sandhurst")) return "Sandhurst";
  return fullName;
}

export function TableView() {
  const { category } = useAppState();
  const sports = CATEGORY_SPORTS[category];
  const [liveStandings, setLiveStandings] = useState<
    Record<string, GroupPool[]>
  >({});

  useEffect(() => {
    let active = true;
    fetch(`/api/standings?division=${category}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.sports) return;
        setLiveStandings(data.sports);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [category]);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Pools &amp; standings</p>
          <h1 className="h1-page">Points Table</h1>
          <CategoryNotice />
        </div>
      </div>

      <div className="card" style={{ marginBottom: "20px" }}>
        <strong style={{ display: "block", fontSize: "16px" }}>
          Official Group A &amp; Group B Points Table
        </strong>
        <p className="caption" style={{ margin: "6px 0 0" }}>
          Win = 2 pts · Draw / Tie = 1 pt · Loss = 0 pts. Standings update automatically as live match results are recorded.
        </p>
      </div>

      <div className="standings-grid">
        {sports.map((sId) => {
          const sInfo = SPORTS_BY_ID[sId];
          const fallbackGroups: GroupPool[] = (
            OFFICIAL_GROUPS[category][sId] ?? []
          ).map((g) => ({
            label: g.label,
            rows: g.teams.map((t) => ({
              team: t,
              played: 0,
              won: 0,
              lost: 0,
              drawn: 0,
              points: 0,
            })),
          }));
          const groups = liveStandings[sId] ?? fallbackGroups;

          return (
            <section
              key={sId}
              className="card"
              aria-label={`${sInfo?.name ?? sId} points table`}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  gap: "8px",
                  marginBottom: "12px",
                }}
              >
                <div>
                  <h2 className="h2-section">{sInfo?.name ?? sId}</h2>
                  <span className="caption">{sInfo?.tag}</span>
                </div>
                <Link
                  href={`/${category}/${SPORT_ROUTE_SLUG[sId]}`}
                  className="text-link-btn"
                  style={{ fontSize: "12px", fontWeight: 700, textDecoration: "none" }}
                >
                  Full table →
                </Link>
              </div>

              {groups.map((grp) => (
                <div key={grp.label} style={{ marginTop: "12px" }}>
                  <p className="eyebrow" style={{ marginBottom: "6px" }}>
                    {grp.label} ({grp.rows.length})
                  </p>
                  <div className="table-wrap">
                    <table className="standings-table">
                      <thead>
                        <tr>
                          <th scope="col">#</th>
                          <th scope="col">Team</th>
                          <th scope="col">P</th>
                          <th scope="col">W</th>
                          <th scope="col">L</th>
                          <th scope="col">PTS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {grp.rows.map((row, idx) => {
                          const displayTeam = shortenTeamDisplay(row.team);
                          return (
                            <tr key={row.team}>
                              <td>{idx + 1}</td>
                              <td>
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    fontWeight: 700,
                                  }}
                                >
                                  <TeamCircle name={displayTeam} small />
                                  <span>
                                    {displayTeam}
                                    {displayTeam === HOST_TEAM ? " (Host)" : ""}
                                  </span>
                                </span>
                              </td>
                              <td>{row.played}</td>
                              <td>{row.won}</td>
                              <td>{row.lost}</td>
                              <td style={{ fontWeight: 800 }}>{row.points}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
