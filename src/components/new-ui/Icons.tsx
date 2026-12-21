"use client";

import type { SportId } from "@/data/new-ui/schedule.js";

export type UiIconName =
  | 'home'
  | 'play'
  | 'calendar'
  | 'table'
  | 'book'
  | 'menu'
  | 'close'
  | 'bell'
  | 'clock'
  | 'user'
  | 'arrowRight'
  | 'download'
  | 'pin'
  | 'phone'
  | 'settings'
  | 'check'
  | 'sun'
  | 'moon'
  | 'trophy'
  | 'info';

const ICON_PATHS: Record<UiIconName, string> = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z',
  play: 'M7 5.5v13l11-6.5-11-6.5Z',
  calendar: 'M4 6.5h16v13.5H4z M4 10.5h16 M8 3.5v3 M16 3.5v3',
  table: 'M3 5h18v14H3z M3 10h18 M9 10v9 M15 10v9',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H12v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z M20 5.5A2.5 2.5 0 0 0 17.5 3H12v16h5.5a2.5 2.5 0 0 1 2.5 2V5.5Z',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  close: 'M6 6l12 12 M18 6L6 18',
  bell: 'M6 9.5a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6.5H4c.5-1 2-2.5 2-6.5Z M10 19.5a2 2 0 0 0 4 0',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 7v5l3.5 2',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M4 21c0-3.8 3.5-6 8-6s8 2.2 8 6',
  arrowRight: 'M5 12h14 M13 6l6 6-6 6',
  download: 'M12 4v11 M7.5 11.5 12 16l4.5-4.5 M4 20h16',
  pin: 'M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z M12 10a2.5 2.5 0 1 0 0 .01',
  phone: 'M6 3h3l2 5-2 1.5a11.5 11.5 0 0 0 5.5 5.5L16 13l5 2v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4 5.2 2 2 0 0 1 6 3Z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z',
  check: 'M5 12.5 10 17.5 19 7',
  sun: 'M12 4V2 M12 22v-2 M4.93 4.93 6.34 6.34 M17.66 17.66l1.41 1.41 M4 12H2 M22 12h-2 M6.34 17.66l-1.41 1.41 M19.07 4.93l-1.41 1.41 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  moon: 'M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4Z M8 5H5a2 2 0 0 0-2 2v1a3 3 0 0 0 3 3h2 M16 5h3a2 2 0 0 1 2 2v1a3 3 0 0 1-3 3h-2 M12 13v4 M8 20h8',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 11v5 M12 8h.01',
};

export function UiIcon({ name, size = 20 }: { name: UiIconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

export function SportPictogram({ sport, className }: { sport: SportId; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {sport === 'cricket' && (
        <>
          <path d="M20 47 39 21l6 4-19 26z" />
          <path d="M39 21l4-5 5 3-3 5" />
          <path d="M25 43l6 4" />
          <circle cx="48" cy="47" r="5" />
        </>
      )}
      {sport === 'football' && (
        <>
          <circle cx="32" cy="32" r="21" />
          <path d="M32 22l9 6.5-3.4 10h-11L23 28.5z" />
          <path d="M32 22v-11M41 28.5l10-3M37.6 38.5l6 9M26.4 38.5l-6 9M23 28.5l-10-3" />
        </>
      )}
      {sport === 'volleyball' && (
        <>
          <circle cx="32" cy="32" r="21" />
          <path d="M14 22c9 2 20 8 25 19M32 11c-3 9-3 22 3 33M50 24c-9 1-21 6-28 16" />
        </>
      )}
      {sport === 'pickleball' && (
        <>
          <rect x="12" y="9" width="24" height="30" rx="9" transform="rotate(-20 24 24)" />
          <path d="M30 39l8 12" />
          <circle cx="47" cy="46" r="4.5" />
        </>
      )}
      {sport === 'khokho' && (
        <>
          <circle cx="18" cy="24" r="4" />
          <circle cx="43" cy="33" r="4" />
          <path d="M22 27c4 2 8 3 12 3" strokeDasharray="3 5" />
          <path d="M48 26l4 7-9 1" />
        </>
      )}
      {sport === 'throwball' && (
        <>
          <circle cx="32" cy="33" r="12" />
          <path d="M20 24c-5 3-7 8-6 14M44 24c5 3 7 8 6 14" strokeDasharray="4 5" />
          <path d="M16 15l4 4M48 15l-4 4" />
        </>
      )}
      {sport === 'tug' && (
        <>
          <path d="M6 40c8-8 14 4 21-3s13 3 21-4" />
          <circle cx="31" cy="33" r="5" />
          <path d="M9 34l-4 6M9 34l-5 2M55 27l5 5M55 27l4-3" />
        </>
      )}
      {sport === 'badminton' && (
        <>
          <path d="M32 10c6 0 10 4 10 9 0 6-6 10-10 15-4-5-10-9-10-15 0-5 4-9 10-9Z" />
          <path d="M22 19h20M26 14.5 32 34M38 14.5 32 34" />
          <circle cx="32" cy="42" r="6" />
        </>
      )}
      {sport === 'tt' && (
        <>
          <path d="M34 14a12 12 0 1 0 0 24 12 12 0 0 0 0-24Z" />
          <path d="M32 38l-6 14" />
          <circle cx="48" cy="19" r="5" />
          <path d="M8 46h48" />
        </>
      )}
      {sport === 'chess' && (
        <>
          <path d="M22 52h24l-2-9H24l-2 9Z" />
          <path d="M26 43c-2-6 2-10 6-13-1-4 3-7 6-6l-2 4 6 3-3 4 4 4-4 2c3 2 4 4 5 8" />
        </>
      )}
      {sport === 'carrom' && (
        <>
          <rect x="13" y="13" width="38" height="38" rx="5" />
          <circle cx="19" cy="19" r="2.2" />
          <circle cx="45" cy="19" r="2.2" />
          <circle cx="19" cy="45" r="2.2" />
          <circle cx="45" cy="45" r="2.2" />
          <circle cx="32" cy="32" r="6" />
        </>
      )}
    </svg>
  );
}
