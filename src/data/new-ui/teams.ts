import { SCHEDULE_TEAMS, type Category } from './schedule';

export const TEAM_ABBR: Record<string, string> = {
  Vadodara: 'VAD',
  Ahmedabad: 'AHM',
  VVN: 'VVN',
  Pune: 'PUN',
  Surat: 'SUR',
  Bhavnagar: 'BHA',
  Andheri: 'AND',
  Sandhurst: 'SAN',
};

export const HOST_TEAM = 'Vadodara';

export function getTeamCode(name: string): string {
  if (TEAM_ABBR[name]) return TEAM_ABBR[name];
  const cleaned = name.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return cleaned.slice(0, 3) || 'TBD';
}

export function isScheduleTeam(name: string, category?: Category): boolean {
  if (category) return SCHEDULE_TEAMS[category].includes(name);
  return SCHEDULE_TEAMS.boys.includes(name) || SCHEDULE_TEAMS.girls.includes(name);
}

/**
 * Existing registration branch options (kept as-is per project decision 14.7;
 * note VVN, Andheri, and Sandhurst are in the schedule but not in this list).
 */
export const REGISTRATION_BRANCHES: string[] = [
  'Vadodara',
  'Ahmedabad',
  'Mumbai',
  'Bhavnagar',
  'Surat',
  'Pune',
  'Rajkot',
  'Anand',
];

/**
 * Existing registration girls' sport limit (kept as-is per project decision 14.8;
 * schedule includes additional outdoor sports for girls).
 */
export const REGISTRATION_GIRLS_SPORTS = ['badminton', 'tt', 'carrom', 'chess'] as const;
