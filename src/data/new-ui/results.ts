import { MATCHES, SCHEDULE_VENUES, type RawMatch } from './schedule';

export interface MatchResultEntry {
  score: string;
  completed?: boolean;
  winner?: string;
  note?: string;
}

export interface MatchOverrideEntry {
  a?: string;
  b?: string;
  time?: string;
  end?: string;
  venue?: string;
}

export interface LiveNoticeEntry {
  id: string;
  time: string;
  title: string;
  body: string;
}

export interface ResultsPayload {
  updatedAt: string;
  results: Record<string, MatchResultEntry>;
  overrides: Record<string, MatchOverrideEntry>;
  notices: LiveNoticeEntry[];
}

export const EMPTY_RESULTS: ResultsPayload = {
  updatedAt: '',
  results: {},
  overrides: {},
  notices: [],
};

const MATCH_ID_SET = new Set(MATCHES.map((m) => m.id));
const VENUE_ID_SET = new Set(SCHEDULE_VENUES.map((v) => v.id));

function isValidTime24(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function toMins(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function isValidIsoTime(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms);
}

export function validateResultsPayload(raw: unknown): ResultsPayload {
  if (!raw || typeof raw !== 'object') return EMPTY_RESULTS;
  const obj = raw as Record<string, unknown>;

  const updatedAt = isValidIsoTime(obj.updatedAt) ? obj.updatedAt : '';

  const results: Record<string, MatchResultEntry> = {};
  if (obj.results && typeof obj.results === 'object') {
    for (const [id, entry] of Object.entries(obj.results as Record<string, unknown>)) {
      if (!MATCH_ID_SET.has(id) || !entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const score = typeof e.score === 'string' ? e.score.trim() : '';
      if (!score) continue;
      results[id] = {
        score,
        completed: typeof e.completed === "boolean" ? e.completed : undefined,
        winner: typeof e.winner === 'string' ? e.winner.trim() : undefined,
        note: typeof e.note === 'string' ? e.note.trim() : undefined,
      };
    }
  }

  const overrides: Record<string, MatchOverrideEntry> = {};
  if (obj.overrides && typeof obj.overrides === 'object') {
    for (const [id, entry] of Object.entries(obj.overrides as Record<string, unknown>)) {
      if (!MATCH_ID_SET.has(id) || !entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const clean: MatchOverrideEntry = {};
      if (typeof e.a === 'string' && e.a.trim()) clean.a = e.a.trim();
      if (typeof e.b === 'string' && e.b.trim()) clean.b = e.b.trim();
      if (isValidTime24(e.time) && isValidTime24(e.end) && toMins(e.end) > toMins(e.time)) {
        clean.time = e.time;
        clean.end = e.end;
      }
      if (typeof e.venue === 'string' && VENUE_ID_SET.has(e.venue)) {
        clean.venue = e.venue;
      }
      if (Object.keys(clean).length > 0) {
        overrides[id] = clean;
      }
    }
  }

  const notices: LiveNoticeEntry[] = [];
  if (Array.isArray(obj.notices)) {
    for (const item of obj.notices) {
      if (!item || typeof item !== 'object') continue;
      const n = item as Record<string, unknown>;
      const id = typeof n.id === 'string' ? n.id.trim() : '';
      const title = typeof n.title === 'string' ? n.title.trim() : '';
      const body = typeof n.body === 'string' ? n.body.trim() : '';
      if (!id || !title || !body || !isValidIsoTime(n.time)) continue;
      notices.push({ id, time: n.time, title, body });
    }
  }

  return { updatedAt, results, overrides, notices };
}

export interface HydratedMatch extends RawMatch {
  hasResult: boolean;
  winner?: string;
}

export function applyResultsToMatches(matches: RawMatch[], payload: ResultsPayload): HydratedMatch[] {
  return matches.map((m) => {
    const ov = payload.overrides[m.id];
    const res = payload.results[m.id];
    const a = ov?.a ?? m.a;
    const b = ov?.b ?? m.b;
    const clearedTbd = ov?.a || ov?.b ? false : Boolean(m.tbd);
    const score = res?.score ?? m.score;
    const winner = res?.winner ?? m.winner;
    const note = res?.note || m.note;
    return {
      ...m,
      a,
      b,
      tbd: clearedTbd,
      time: ov?.time ?? m.time,
      end: ov?.end ?? m.end,
      venue: ov?.venue ?? m.venue,
      score,
      winner,
      note,
      hasResult: res?.completed ?? Boolean(score && score.trim()),
    };
  });
}

export async function fetchResultsJson(): Promise<ResultsPayload | null> {
  try {
    const response = await fetch('/api/live-overview', { cache: 'no-store' });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return validateResultsPayload(data);
  } catch {
    return null;
  }
}
