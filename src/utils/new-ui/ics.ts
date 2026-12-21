import type { HydratedMatch } from '@/data/new-ui/results';
import { SPORTS_BY_ID } from '@/data/new-ui/sports';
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

export function downloadMatchIcs(match: HydratedMatch): void {
  const startMs = toIstMs(match.day, match.time);
  const endMs = toIstMs(match.day, match.end);
  const sportName = SPORTS_BY_ID[match.sport]?.name ?? match.sport;
  const catLabel = match.category === 'girls' ? 'Girls' : 'Boys';
  const summary = `${match.a} v ${match.b} (${sportName}, ${catLabel})`;
  const description = `SMJV YOUTH FESTIVAL 2026 · ${match.stage} · ${formatReportBy(match.time)} at ${match.venue}`;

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
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:Report to ${match.venue} in 10 minutes: ${summary}`,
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
