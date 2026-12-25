import { DAYS, MATCHES, SCHEDULE_META, type DayId, type RawMatch } from '@/data/new-ui/schedule';

export type MatchStatus = 'upcoming' | 'live' | 'result_awaited' | 'ended';

const DAY_ISO: Record<DayId, string> = DAYS.reduce(
  (acc, d) => {
    acc[d.id] = d.iso;
    return acc;
  },
  {} as Record<DayId, string>,
);

/**
 * Convert a day + HH:MM IST string to epoch milliseconds (+05:30 regardless of device timezone).
 */
export function toIstMs(day: DayId, hhmm: string): number {
  const iso = DAY_ISO[day];
  return Date.parse(`${iso}T${hhmm}:00+05:30`);
}

/**
 * Subtract minutes from an HH:MM time (within the same tournament day).
 */
export function subtractMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.max(0, h * 60 + m - minutes);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

/**
 * Format 24h HH:MM as 12-hour AM/PM ("12:10 PM").
 */
export function formatAmPm(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatAmPm(start)} - ${formatAmPm(end)}`;
}

export function formatReportBy(start: string, reportMinutes = SCHEDULE_META.reportMinutes): string {
  return `Report by ${formatAmPm(subtractMinutes(start, reportMinutes))}`;
}

export function formatIstTimestamp(isoString: string): string {
  const ms = Date.parse(isoString);
  if (!Number.isFinite(ms)) return '';
  const ist = new Date(ms + 330 * 60 * 1000);
  const h = ist.getUTCHours();
  const m = String(ist.getUTCMinutes()).padStart(2, '0');
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period}`;
}

export function getMatchStatus(
  match: Pick<RawMatch, 'day' | 'time' | 'end'> & { score?: string; hasResult?: boolean },
  nowMs: number,
): MatchStatus {
  const hasResult = Boolean(match.score && match.score.trim());
  if (hasResult) return match.hasResult === false ? 'live' : 'ended';
  const startMs = toIstMs(match.day, match.time);
  const endMs = toIstMs(match.day, match.end);
  if (nowMs < startMs) return 'upcoming';
  if (nowMs <= endMs) return 'live';
  return 'result_awaited';
}

export function statusLabel(status: MatchStatus): string {
  switch (status) {
    case 'live':
      return 'LIVE';
    case 'upcoming':
      return 'UPCOMING';
    case 'result_awaited':
      return 'RESULT AWAITED';
    case 'ended':
      return 'ENDED';
  }
}

export function getStartsAtMs(): number {
  return Date.parse(SCHEDULE_META.startsAt);
}

export function getFestivalEndsAtMs(matches: RawMatch[] = MATCHES): number {
  let maxEnd = getStartsAtMs();
  for (const m of matches) {
    const end = toIstMs(m.day, m.end);
    if (end > maxEnd) maxEnd = end;
  }
  return maxEnd;
}

const OPENING_TARGET_MS = Date.parse('2026-12-24T09:30:00+05:30');

export function getCountdownParts(nowMs: number): {
  days: string;
  hours: string;
  mins: string;
  secs: string;
  done: boolean;
} {
  const totalSec = Math.max(0, Math.floor((OPENING_TARGET_MS - nowMs) / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
    done: totalSec === 0,
  };
}

export function getCountdownLabel(nowMs: number, matches: RawMatch[] = MATCHES): string {
  const endMs = getFestivalEndsAtMs(matches);
  if (nowMs > endMs) return 'Festival complete';
  if (nowMs >= OPENING_TARGET_MS) {
    const activeDay = getActiveIstDay(nowMs);
    const dayObj = DAYS.find((d) => d.id === activeDay);
    return dayObj ? `00:00:00 · Day ${dayObj.n} Live` : '00:00:00 · Tournament Live';
  }
  const totalSec = Math.max(0, Math.floor((OPENING_TARGET_MS - nowMs) / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return days > 0 ? `${days}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

export function getActiveIstDay(nowMs: number): DayId {
  const ist = new Date(nowMs + 330 * 60 * 1000);
  const isoDate = `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(
    ist.getUTCDate(),
  ).padStart(2, '0')}`;
  const found = DAYS.find((d) => d.iso === isoDate);
  return found ? found.id : 'd1';
}

export function isSameIstDay(nowMs: number, day: DayId): boolean {
  const ist = new Date(nowMs + 330 * 60 * 1000);
  const isoDate = `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(
    ist.getUTCDate(),
  ).padStart(2, '0')}`;
  return DAY_ISO[day] === isoDate;
}

export function minutesUntilStart(match: Pick<RawMatch, 'day' | 'time'>, nowMs: number): number {
  return Math.round((toIstMs(match.day, match.time) - nowMs) / 60000);
}

export function sortMatchesChronologically<T extends Pick<RawMatch, 'day' | 'time' | 'id'>>(list: T[]): T[] {
  return list.slice().sort((a, b) => {
    const tDiff = toIstMs(a.day, a.time) - toIstMs(b.day, b.time);
    return tDiff !== 0 ? tDiff : a.id.localeCompare(b.id);
  });
}
