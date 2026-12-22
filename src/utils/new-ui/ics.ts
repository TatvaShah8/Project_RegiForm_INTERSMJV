import type { HydratedMatch } from '@/data/new-ui/results';
import { SPORTS_BY_ID } from '@/data/new-ui/sports';
import { getNewUiMatchHref } from './matchLink';
import { formatReportBy, toIstMs } from './time';

function toUtcIcsStamp(ms: number): string {
  const d = new Date(ms);
  return (
    d.getUTCFullYear() +
    String(d.getUTCMonth() + 1).padStart(2, '0') +
    String(d.getUTCDate()).padStart(2, '0') +
    'T' +
    String(d.getUTCHours()).padStart(2, '0') +
    String(d.getUTCMinutes()).padStart(2, '0') +
    String(d.getUTCSeconds()).padStart(2, '0') +
    'Z'
  );
}

function getMatchShareUrl(match: HydratedMatch, origin?: string): string {
  const base =
    origin ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://smjvyouthfestival.com');
  return `${base.replace(/\/$/, '')}${getNewUiMatchHref(match)}`;
}

export function getGoogleCalendarUrl(match: HydratedMatch, origin?: string): string {
  const startMs = toIstMs(match.day, match.time);
  const endMs = toIstMs(match.day, match.end);
  const sportName = SPORTS_BY_ID[match.sport]?.name ?? match.sport;
  const catLabel = match.category === 'girls' ? 'Girls' : 'Boys';
  const summary = `${match.a} v ${match.b} (${sportName}, ${catLabel})`;
  const matchUrl = getMatchShareUrl(match, origin);
  const details = [
    `SMJV YOUTH FESTIVAL 2026 · ${match.stage}`,
    `${formatReportBy(match.time)} at ${match.venue}`,
    '',
    `Live Score & Match Page: ${matchUrl}`,
  ].join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    dates: `${toUtcIcsStamp(startMs)}/${toUtcIcsStamp(endMs)}`,
    ctz: 'Asia/Kolkata',
    location: `${match.venue} (${sportName}), Sama Sports Complex, Vadodara`,
    details,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadMatchIcs(match: HydratedMatch): void {
  const startMs = toIstMs(match.day, match.time);
  const endMs = toIstMs(match.day, match.end);
  const sportName = SPORTS_BY_ID[match.sport]?.name ?? match.sport;
  const catLabel = match.category === 'girls' ? 'Girls' : 'Boys';
  const summary = `${match.a} v ${match.b} (${sportName}, ${catLabel})`;
  const matchUrl = getMatchShareUrl(match);
  const description = `SMJV YOUTH FESTIVAL 2026 · ${match.stage} · ${formatReportBy(match.time)} at ${match.venue}\\nLive Score & Match Page: ${matchUrl}`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SMJV YOUTH FESTIVAL 2026//Fixtures//EN',
    'BEGIN:VEVENT',
    `UID:smjv-youth-festival-2026-${match.id}@smjv.local`,
    `DTSTAMP:${toUtcIcsStamp(Date.now())}`,
    `DTSTART:${toUtcIcsStamp(startMs)}`,
    `DTEND:${toUtcIcsStamp(endMs)}`,
    `SUMMARY:${summary}`,
    `LOCATION:${match.venue} (${sportName})`,
    `DESCRIPTION:${description}`,
    `URL:${matchUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:Report to ${match.venue} in 15 minutes: ${summary}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SMJV-YOUTH-FESTIVAL-2026-${match.id}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
