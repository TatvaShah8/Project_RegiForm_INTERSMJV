"use client";

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { getNewUiMatchHref } from "@/utils/new-ui/matchLink";
import { CATEGORY_SPORTS, type SportId } from "@/data/new-ui/schedule.js";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import { useAppState } from "@/components/new-ui/useAppState";
import { CategoryNotice, MaroonMatchCard } from "@/components/new-ui/MatchComponents";
import { getGoogleCalendarUrl } from "@/utils/new-ui/ics";
import { formatAmPm, formatIstTimestamp, formatTimeRange, getMatchStatus, sortMatchesChronologically } from "@/utils/new-ui/time";

export function LiveView() {
  const { category, matches, nowMs, resultsPayload, reminders, toggleReminder, navigate } = useAppState();
  const [sportFilter, setSportFilter] = useState<SportId | 'all'>('all');

  const categorySports = CATEGORY_SPORTS[category];

  const liveMatches = useMemo(() => {
    return sortMatchesChronologically(matches).filter((m) => {
      if (m.category !== category) return false;
      if (sportFilter !== 'all' && m.sport !== sportFilter) return false;
      return getMatchStatus(m, nowMs) === 'live';
    });
  }, [matches, category, sportFilter, nowMs]);

  const nextUpcoming = useMemo(() => {
    return sortMatchesChronologically(matches).find((m) => {
      if (m.category !== category) return false;
      if (sportFilter !== 'all' && m.sport !== sportFilter) return false;
      return getMatchStatus(m, nowMs) === 'upcoming';
    });
  }, [matches, category, sportFilter, nowMs]);

  const updatedLabel = resultsPayload.updatedAt
    ? `Updated ${formatIstTimestamp(resultsPayload.updatedAt)}`
    : '';

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Match centre · IST</p>
          <h1 className="h1-page">Live now</h1>
          <CategoryNotice />
        </div>
        {updatedLabel && (
          <span className="caption tabular" aria-live="polite">
            {updatedLabel}
          </span>
        )}
      </div>

      <div className="chip-rail" role="group" aria-label="Filter live matches by sport" style={{ marginBottom: '20px' }}>
        <button
          type="button"
          className="chip"
          aria-pressed={sportFilter === 'all'}
          onClick={() => setSportFilter('all')}
        >
          All sports
        </button>
        {categorySports.map((id) => (
          <button
            key={id}
            type="button"
            className="chip"
            aria-pressed={sportFilter === id}
            onClick={() => setSportFilter(id)}
          >
            {SPORTS_BY_ID[id]?.name ?? id}
          </button>
        ))}
      </div>

      {liveMatches.length > 0 ? (
        <div className="stack-lg">
          <MaroonMatchCard match={liveMatches[0]} showScoreNote />

          {liveMatches.length > 1 && (
            <section aria-label="Other live matches">
              <h2 className="h2-section" style={{ marginBottom: '12px' }}>
                Also live
              </h2>
              <div className="match-list">
                {liveMatches.slice(1).map((m) => (
                  <div key={m.id} className="match-row">
                    <div className="match-time-col">
                      <span className="match-time-range">{formatTimeRange(m.time, m.end)}</span>
                      <span className="match-id-stage">{m.id}</span>
                    </div>
                    <div className="match-main-col">
                      <Link
                        href={getNewUiMatchHref(m)}
                        style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}
                        className="group"
                      >
                        <div className="match-teams group-hover:underline">
                          {m.a} v {m.b} · {SPORTS_BY_ID[m.sport]?.name ?? m.sport} · {m.venue}
                        </div>
                        <div className="match-meta">
                          {m.score ? `Score: ${m.score}` : 'Score updates when entered by the organisers'}
                        </div>
                      </Link>
                    </div>
                    <div className="match-right-col">
                      <span className="badge badge-live">
                        <span className="live-dot" aria-hidden="true" />
                        LIVE
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="card">
          <h2 className="h2-section">Nothing live right now</h2>
          {nextUpcoming ? (
            <>
              <p className="lead" style={{ marginTop: '8px' }}>
                Next: {nextUpcoming.a} v {nextUpcoming.b} · {SPORTS_BY_ID[nextUpcoming.sport]?.name ?? nextUpcoming.sport} · {formatAmPm(nextUpcoming.time)} · {nextUpcoming.venue}
              </p>
              {reminders.has(nextUpcoming.id) && (
                <p className="caption" style={{ marginTop: '6px', color: 'var(--maroon)', fontWeight: 700 }}>
                  Saved ·{' '}
                  <a
                    href={getGoogleCalendarUrl(nextUpcoming)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--maroon)', textDecoration: 'underline', fontWeight: 700 }}
                  >
                    Open Google Calendar →
                  </a>
                </p>
              )}
              <div className="cluster" style={{ marginTop: '16px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const wasSaved = reminders.has(nextUpcoming.id);
                    toggleReminder(nextUpcoming.id);
                    if (!wasSaved) {
                      window.open(getGoogleCalendarUrl(nextUpcoming), '_blank', 'noopener,noreferrer');
                    }
                  }}
                >
                  {reminders.has(nextUpcoming.id) ? 'Reminder saved' : 'Set reminder'}
                </button>
                <button type="button" className="btn btn-outline" onClick={() => navigate('fixtures')}>
                  Open fixtures
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="lead" style={{ marginTop: '8px' }}>
                No upcoming fixtures match this filter for the current tournament schedule.
              </p>
              <div className="cluster" style={{ marginTop: '16px' }}>
                <button type="button" className="btn btn-outline" onClick={() => navigate('fixtures')}>
                  Open fixtures
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
