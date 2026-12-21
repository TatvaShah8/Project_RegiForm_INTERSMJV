"use client";

import { Fragment, useMemo, useState } from 'react';
import { BOYS_RULEBOOK_PDF, GIRLS_RULEBOOK_PDF } from "@/data/new-ui/rules";
import { CATEGORY_SPORTS, DAYS, SCHEDULE_TEAMS, SCHEDULE_VENUES, type DayId } from "@/data/new-ui/schedule.js";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import { useAppState } from "@/components/new-ui/useAppState";
import { SportPictogram, UiIcon } from "@/components/new-ui/Icons";
import { CategoryNotice, MatchRow } from "@/components/new-ui/MatchComponents";
import {
  formatAmPm,
  formatReportBy,
  getMatchStatus,
  isSameIstDay,
  minutesUntilStart,
  sortMatchesChronologically,
  toIstMs,
} from "@/utils/new-ui/time";

export function FixturesView() {
  const {
    category,
    matches,
    nowMs,
    fixtureDay,
    setFixtureDay,
    fixtureSport,
    setFixtureSport,
    fixtureVenue,
    setFixtureVenue,
    myTeam,
    setMyTeam,
    onlyMyTeam,
    setOnlyMyTeam,
    navigate,
  } = useAppState();

  const [pickingTeam, setPickingTeam] = useState(false);

  const categorySports = CATEGORY_SPORTS[category];
  const categoryTeams = SCHEDULE_TEAMS[category];

  const filteredMatches = useMemo(() => {
    return sortMatchesChronologically(matches).filter((m) => {
      if (m.category !== category) return false;
      if (fixtureDay !== 'all' && m.day !== fixtureDay) return false;
      if (fixtureSport !== 'all' && m.sport !== fixtureSport) return false;
      if (fixtureVenue !== 'all' && m.venue !== fixtureVenue) return false;
      if (onlyMyTeam && myTeam && m.a !== myTeam && m.b !== myTeam) return false;
      return true;
    });
  }, [matches, category, fixtureDay, fixtureSport, fixtureVenue, onlyMyTeam, myTeam]);

  const hasActiveFilters =
    fixtureSport !== 'all' || fixtureVenue !== 'all' || onlyMyTeam;

  const resetFilters = () => {
    setFixtureSport('all');
    setFixtureVenue('all');
    setOnlyMyTeam(false);
  };

  const dayObj = DAYS.find((d) => d.id === fixtureDay);

  const pinnedNextUp = useMemo(() => {
    if (fixtureDay === 'all' || !isSameIstDay(nowMs, fixtureDay)) return null;
    return filteredMatches.find((m) => getMatchStatus(m, nowMs) === 'upcoming') ?? null;
  }, [filteredMatches, fixtureDay, nowMs]);

  const nowInsertIndex = useMemo(() => {
    if (fixtureDay === 'all' || !isSameIstDay(nowMs, fixtureDay)) return -1;
    return filteredMatches.findIndex((m) => toIstMs(m.day, m.end) >= nowMs);
  }, [filteredMatches, fixtureDay, nowMs]);

  const activeDayTitle = dayObj ? `${dayObj.short} ${dayObj.date}` : 'all days';

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Official draw · 24-26 December 2026</p>
          <h1 className="h1-page">Fixtures</h1>
          <CategoryNotice />
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('rules')}>
          <UiIcon name="book" size={16} />
          <span>Rules</span>
        </button>
      </div>

      <div className="rule-cards-grid">
        <div className="card card-compact" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <strong style={{ display: 'block', fontSize: '14px' }}>Boys rule book PDF</strong>
            <span className="caption">8-page official playing conditions</span>
          </div>
          <a className="btn btn-outline btn-sm" href={BOYS_RULEBOOK_PDF.href} target="_blank" rel="noopener noreferrer">
            Open PDF
          </a>
        </div>
        <div className="card card-compact" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <strong style={{ display: 'block', fontSize: '14px' }}>Girls rule book PDF</strong>
            <span className="caption">9-page official playing conditions</span>
          </div>
          <a className="btn btn-outline btn-sm" href={GIRLS_RULEBOOK_PDF.href} target="_blank" rel="noopener noreferrer">
            Open PDF
          </a>
        </div>
      </div>

      <div className="sticky-controls">
        <div className="day-tiles" role="tablist" aria-label="Festival days">
          {DAYS.map((d) => {
            const selected = fixtureDay === d.id;
            const isToday = isSameIstDay(nowMs, d.id);
            return (
              <button
                key={d.id}
                type="button"
                role="tab"
                className="day-tile"
                aria-selected={selected}
                onClick={() => setFixtureDay(d.id as DayId)}
              >
                <span className="day-tile-top">{d.short.toUpperCase()}</span>
                <span className="day-tile-num">{d.date.split(' ')[0]}</span>
                {isToday && <span className="day-today-pill">Today</span>}
              </button>
            );
          })}
          <button
            type="button"
            role="tab"
            className="day-tile"
            aria-selected={fixtureDay === 'all'}
            onClick={() => setFixtureDay('all')}
          >
            <span className="day-tile-top">ALL</span>
            <span className="day-tile-num">3 Days</span>
          </button>
        </div>

        <div className="filter-bar">
          <div className="chip-rail" role="group" aria-label="Filter fixtures">
            <button
              type="button"
              className="chip"
              aria-pressed={onlyMyTeam}
              onClick={() => {
                if (!myTeam) {
                  setPickingTeam((p) => !p);
                } else {
                  setOnlyMyTeam(!onlyMyTeam);
                }
              }}
            >
              {myTeam ? `My team: ${myTeam}` : 'My team'}
            </button>

            {myTeam && (
              <button
                type="button"
                className="chip"
                aria-pressed={pickingTeam}
                onClick={() => setPickingTeam((p) => !p)}
              >
                Change team
              </button>
            )}

            <button
              type="button"
              className="chip"
              aria-pressed={fixtureSport === 'all'}
              onClick={() => setFixtureSport('all')}
            >
              All sports
            </button>

            {categorySports.map((sId) => (
              <button
                key={sId}
                type="button"
                className="chip"
                aria-pressed={fixtureSport === sId}
                onClick={() => setFixtureSport(sId)}
              >
                <span style={{ width: '18px', height: '18px', display: 'inline-flex' }}>
                  <SportPictogram sport={sId} />
                </span>
                <span>{SPORTS_BY_ID[sId]?.name ?? sId}</span>
              </button>
            ))}

            <label className="sr-only" htmlFor="fixture-venue-select">Filter by venue</label>
            <select
              id="fixture-venue-select"
              className="venue-select"
              value={fixtureVenue}
              onChange={(e) => setFixtureVenue(e.target.value)}
            >
              <option value="all">All venues</option>
              {SCHEDULE_VENUES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id} · {v.kind}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </div>

        {pickingTeam && (
          <div className="card card-compact" style={{ marginTop: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <strong style={{ fontSize: '13px' }}>Pick your hostel team ({category === 'girls' ? 'Girls' : 'Boys'})</strong>
              <button type="button" className="text-link-btn" onClick={() => setPickingTeam(false)}>
                Done
              </button>
            </div>
            <div className="chip-rail">
              {categoryTeams.map((team) => (
                <button
                  key={team}
                  type="button"
                  className="chip"
                  aria-pressed={myTeam === team}
                  onClick={() => {
                    setMyTeam(team);
                    setOnlyMyTeam(true);
                    setPickingTeam(false);
                  }}
                >
                  {team}
                </button>
              ))}
              {myTeam && (
                <button
                  type="button"
                  className="chip"
                  onClick={() => {
                    setMyTeam('');
                    setOnlyMyTeam(false);
                    setPickingTeam(false);
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {pinnedNextUp && (
        <div className="maroon-card" style={{ marginBottom: '16px' }}>
          <div className="maroon-card-top">
            <span className="maroon-kicker">NEXT UP TODAY</span>
            <span className="maroon-kicker tabular">{formatAmPm(pinnedNextUp.time)}</span>
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '17px', fontWeight: 800 }}>
            {pinnedNextUp.a} v {pinnedNextUp.b}
          </p>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--gold-soft)' }} className="tabular">
            Starts in {Math.max(1, minutesUntilStart(pinnedNextUp, nowMs))} min · {formatReportBy(pinnedNextUp.time)} · {pinnedNextUp.venue}
          </p>
        </div>
      )}

      <p className="caption tabular" style={{ marginBottom: '8px' }}>
        Showing {filteredMatches.length} {filteredMatches.length === 1 ? 'match' : 'matches'} ({category === 'girls' ? 'Girls' : 'Boys'})
      </p>

      {filteredMatches.length > 0 ? (
        <div className="match-list">
          {filteredMatches.map((m, idx) => (
            <Fragment key={m.id}>
              {idx === nowInsertIndex && nowInsertIndex > 0 && (
                <div className="now-divider" role="separator">
                  <span>Now</span>
                </div>
              )}
              <MatchRow match={m} showCalendar />
            </Fragment>
          ))}
        </div>
      ) : (
        <div className="card">
          <h2 className="h2-section">No matches for these filters on {activeDayTitle}</h2>
          <p className="lead" style={{ marginTop: '6px' }}>
            Try clearing the sport, venue, or team filters, or view all three tournament days.
          </p>
          <div className="cluster" style={{ marginTop: '16px' }}>
            <button type="button" className="btn btn-primary" onClick={resetFilters}>
              Reset filters
            </button>
            <button type="button" className="btn btn-outline" onClick={() => setFixtureDay('all')}>
              Show all days
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
