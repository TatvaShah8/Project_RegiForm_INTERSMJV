/* SMJV YOUTH FESTIVAL 2026 — Unified Tournament Schedule
 * Generated directly from the official master schedule (src/data/new-ui/schedule.js):
 * - Boys: 80 fixtures across 8 sports (BOYS MATCH SCHEDULE.pdf)
 * - Girls: 54 fixtures across 9 sports (Girls_Final_Schedule_Updated.pdf)
 * Keeping this in sync ensures the Scoring Page, Command Center, Live Match pages,
 * and Standings all use the exact same match IDs, timings, venues, and slugs.
 */

import { MATCHES, type Category, type DayId, type SportId } from "@/data/new-ui/schedule.js";

export interface MatchPairing {
  /** "Team A VS Team B" for league matches, or "Semi Final 1" / "Final" for knockouts */
  label: string;
}

export type MatchStatus = "scheduled" | "live" | "completed" | "delayed";

export interface ScheduleMatch {
  no: string;
  time: string;
  /** Optional court/ground/venue label */
  venue?: string;
  /** Optional live status */
  status?: MatchStatus;
  /** One or more concurrent pairings happening in this time slot */
  pairings: MatchPairing[];
}

export interface ScheduleSport {
  name: string;
  emoji: string;
  matches: ScheduleMatch[];
}

export interface ScheduleDay {
  day: string;
  date: string;
  label: string;
  sports: ScheduleSport[];
}

const DAY_META: Record<DayId, { day: string; date: string; label: string }> = {
  d1: { day: "DAY 1", date: "24 DECEMBER", label: "Opening Day" },
  d2: { day: "DAY 2", date: "25 DECEMBER", label: "Match Day" },
  d3: { day: "DAY 3", date: "26 DECEMBER", label: "Final Day" },
};

const SPORT_META: Record<SportId, { name: string; emoji: string }> = {
  cricket: { name: "CRICKET", emoji: "🏏" },
  football: { name: "FOOTBALL", emoji: "⚽" },
  volleyball: { name: "VOLLEYBALL", emoji: "🏐" },
  throwball: { name: "THROW BALL", emoji: "🏐" },
  khokho: { name: "KHO-KHO", emoji: "🏃" },
  tug: { name: "TUG OF WAR", emoji: "🪢" },
  badminton: { name: "BADMINTON", emoji: "🏸" },
  tt: { name: "TABLE TENNIS", emoji: "🏓" },
  pickleball: { name: "PICKLE BALL", emoji: "🥎" },
  carrom: { name: "CARROM", emoji: "🎯" },
  chess: { name: "CHESS", emoji: "♟️" },
};

function to12Hour(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h24 = Number.parseInt(hStr, 10);
  const mins = mStr ?? "00";
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mins} ${period}`;
}

function buildDivisionSchedule(category: Category): ScheduleDay[] {
  const dayIds: DayId[] = ["d1", "d2", "d3"];
  return dayIds.map((dayId) => {
    const meta = DAY_META[dayId];
    const dayMatches = MATCHES.filter(
      (m) => m.category === category && m.day === dayId
    ).sort((a, b) => a.time.localeCompare(b.time));

    const sportMap = new Map<SportId, ScheduleSport>();
    for (const m of dayMatches) {
      const spMeta = SPORT_META[m.sport];
      if (!sportMap.has(m.sport)) {
        sportMap.set(m.sport, {
          name: spMeta.name,
          emoji: spMeta.emoji,
          matches: [],
        });
      }
      sportMap.get(m.sport)!.matches.push({
        no: m.id,
        time: `${to12Hour(m.time)} – ${to12Hour(m.end)}`,
        venue: m.venue,
        pairings: [{ label: `${m.a} VS ${m.b}` }],
      });
    }

    return {
      day: meta.day,
      date: meta.date,
      label: meta.label,
      sports: Array.from(sportMap.values()),
    };
  });
}

export const BOYS_SCHEDULE: ScheduleDay[] = buildDivisionSchedule("boys");
export const GIRLS_SCHEDULE: ScheduleDay[] = buildDivisionSchedule("girls");
export const SCHEDULE: ScheduleDay[] = BOYS_SCHEDULE;

export interface ByeInfo {
  team: string;
  branch: string;
  sports: string[];
  color: string;
}

/** Official Seeding Byes for Girls Division (from official schedule Page 4) */
export const GIRLS_BYES: ByeInfo[] = [
  { team: "Spirit of Pune", branch: "Pune", sports: ["Table Tennis", "Carrom"], color: "#15803D" },
  { team: "Valorious VVN", branch: "VVN", sports: ["Badminton", "Pickle Ball"], color: "#B45309" },
  { team: "Victorious Vadodara", branch: "Vadodara", sports: ["Kho-Kho", "Chess"], color: "#1D4ED8" },
  { team: "Surtified Rebels", branch: "Surat", sports: ["Cricket", "Throw Ball"], color: "#E11D48" },
  { team: "Ahmedabad Attackers", branch: "Ahmedabad", sports: ["Tug of War"], color: "#D97706" },
];

/** Team color mapping for the schedule badges */
export const TEAM_COLORS: Record<string, string> = {
  "Ahmedabad Attackers": "#D97706",
  "Ahmedabad": "#D97706",
  "Andheri Aces": "#0D7377",
  "Andheri": "#0D7377",
  "Bhavnagar Warriors": "#B91C1C",
  "Bhavnagar": "#B91C1C",
  "Sandhurst Strikers": "#7C3AED",
  "Sandhurst": "#7C3AED",
  "Spirit of Pune": "#15803D",
  "Pune": "#15803D",
  "Valorious VVN": "#B45309",
  "VVN": "#B45309",
  "Victorious Vadodara": "#1D4ED8",
  "Vadodara": "#1D4ED8",
  "Surtified Rebels": "#E11D48",
  "Surat": "#E11D48",
};
