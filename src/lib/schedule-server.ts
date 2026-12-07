import "server-only";
import { tournamentSchedules } from "@/lib/mongodb";
import {
  BOYS_SCHEDULE,
  GIRLS_SCHEDULE,
  type ScheduleDay,
} from "@/lib/schedule";
import {
  canAccessDivision,
  canAccessSport,
  type AdminAccessProfile,
  type DivisionScope,
} from "@/lib/admin-access";

export function getDefaultSchedule(division: DivisionScope): ScheduleDay[] {
  const base = division === "girls" ? GIRLS_SCHEDULE : BOYS_SCHEDULE;
  return structuredClone(base);
}

export interface LiveScheduleResult {
  division: DivisionScope;
  days: ScheduleDay[];
  source: "database" | "default";
  updatedAt?: string;
  updatedBy?: string;
}

export async function getLiveSchedule(
  division: DivisionScope
): Promise<LiveScheduleResult> {
  try {
    const col = await tournamentSchedules();
    const doc = await col.findOne({ division });
    if (doc && Array.isArray(doc.days) && doc.days.length > 0) {
      return {
        division,
        days: doc.days as ScheduleDay[],
        source: "database",
        updatedAt:
          doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : undefined,
        updatedBy: typeof doc.updatedBy === "string" ? doc.updatedBy : undefined,
      };
    }
  } catch {
    // Fall back gracefully to static schedule if MongoDB is unavailable
  }

  return {
    division,
    days: getDefaultSchedule(division),
    source: "default",
  };
}

/**
 * Enforce division & sport scope on the server:
 * If a scoped user only has access to e.g. Cricket, any edits to other sports
 * are ignored and the existing stored sports are preserved.
 */
export function mergeScopedScheduleChanges(
  existingDays: ScheduleDay[],
  incomingDays: ScheduleDay[],
  access: AdminAccessProfile,
  division: DivisionScope
): ScheduleDay[] {
  if (!canAccessDivision(access, division)) {
    throw new Error("FORBIDDEN");
  }

  if (access.isRoot || access.scope.sports.length === 0) {
    return incomingDays;
  }

  const existingDayMap = new Map(existingDays.map((d) => [d.day, d]));

  return incomingDays.map((incomingDay) => {
    const prevDay = existingDayMap.get(incomingDay.day);
    if (!prevDay) return incomingDay;

    const prevSportMap = new Map(
      prevDay.sports.map((s) => [s.name.trim().toUpperCase(), s])
    );

    const mergedSports = incomingDay.sports.map((sport) => {
      if (canAccessSport(access, sport.name)) {
        return sport;
      }
      return prevSportMap.get(sport.name.trim().toUpperCase()) ?? sport;
    });

    return {
      ...prevDay,
      sports: mergedSports,
    };
  });
}

export async function saveLiveSchedule(
  division: DivisionScope,
  days: ScheduleDay[],
  actorEmail: string
): Promise<LiveScheduleResult> {
  const col = await tournamentSchedules();
  const now = new Date();
  await col.updateOne(
    { division },
    {
      $set: {
        division,
        days,
        updatedAt: now,
        updatedBy: actorEmail,
      },
      $setOnInsert: {
        createdAt: now,
      },
    },
    { upsert: true }
  );

  return {
    division,
    days,
    source: "database",
    updatedAt: now.toISOString(),
    updatedBy: actorEmail,
  };
}

export async function resetLiveSchedule(
  division: DivisionScope,
  actorEmail: string
): Promise<LiveScheduleResult> {
  const defaults = getDefaultSchedule(division);
  return saveLiveSchedule(division, defaults, actorEmail);
}
