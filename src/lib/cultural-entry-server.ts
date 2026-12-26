import "server-only";
import {
  authenticatedEntryOperator,
  loadEntryRoster,
  lookupEntryParticipant,
  todayIstDateString,
  type EntryParticipant,
} from "@/lib/entry-server";

export { authenticatedEntryOperator, loadEntryRoster, lookupEntryParticipant, todayIstDateString };
export type { EntryParticipant };

export function isCulturalRole(role: string | undefined | null): boolean {
  return String(role || "").trim().toLowerCase() === "cultural";
}

export function formatIstTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}
