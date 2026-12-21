export type Category = 'boys' | 'girls';

export type DayId = 'd1' | 'd2' | 'd3';

export type SportId =
  | 'cricket'
  | 'football'
  | 'volleyball'
  | 'throwball'
  | 'khokho'
  | 'tug'
  | 'badminton'
  | 'tt'
  | 'pickleball'
  | 'carrom'
  | 'chess';

export interface ScheduleMeta {
  dates: string;
  startsAt: string;
  reportMinutes: number;
  sample: boolean;
}

export interface DayInfo {
  id: DayId;
  iso: string;
  short: string;
  date: string;
  long: string;
  n: number;
}

export interface VenueInfo {
  id: string;
  name: string;
  kind: string;
}

export interface RawMatch {
  id: string;
  category: Category;
  sport: SportId;
  day: DayId;
  time: string;
  end: string;
  venue: string;
  a: string;
  b: string;
  stage: string;
  tbd?: boolean;
  score?: string;
  winner?: string;
  note?: string;
}

export const SCHEDULE_META: ScheduleMeta;
export const DAYS: DayInfo[];
export const SCHEDULE_TEAMS: Record<Category, string[]>;
export const CATEGORY_SPORTS: Record<Category, SportId[]>;
export const SCHEDULE_VENUES: VenueInfo[];
export const MATCHES: RawMatch[];
