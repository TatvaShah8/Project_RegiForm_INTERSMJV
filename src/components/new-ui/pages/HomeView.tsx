"use client";

import { useMemo } from 'react';
import { BOYS_RULEBOOK_PDF, GIRLS_RULEBOOK_PDF } from "@/data/new-ui/rules";
import { CATEGORY_SPORTS, DAYS, type Category } from "@/data/new-ui/schedule.js";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import { useAppState } from "@/components/new-ui/useAppState";
import { SportPictogram } from "@/components/new-ui/Icons";
import { CategoryNotice, MaroonMatchCard, MatchRow } from "@/components/new-ui/MatchComponents";
import {
  getActiveIstDay,
  getCountdownParts,
  getMatchStatus,
  sortMatchesChronologically,
} from "@/utils/new-ui/time";

export function HomeView() {
  const { category, myTeam, nowMs, matches, navigate } = useAppState();

  const categoryMatches = useMemo(
    () => sortMatchesChronologically(matches.filter((m) => m.category === category)),
    [matches, category],
  );

  const liveMatches = useMemo(
    () => categoryMatches.filter((m) => getMatchStatus(m, nowMs) === 'live'),
    [categoryMatches, nowMs],
  );

  const nextMatch = useMemo(
    () => categoryMatches.find((m) => getMatchStatus(m, nowMs) === 'upcoming') ?? null,
    [categoryMatches, nowMs],
  );

  const upNext = useMemo(() => {
    const upcoming = categoryMatches.filter((m) => getMatchStatus(m, nowMs) === 'upcoming');
    if (myTeam) {
      const mine = upcoming.filter((m) => m.a === myTeam || m.b === myTeam);
      if (mine.length > 0) return mine.slice(0, 4);
    }
    return upcoming.slice(0, 4);
  }, [categoryMatches, nowMs, myTeam]);

  const activeDay = getActiveIstDay(nowMs);
  const activeDayObj = DAYS.find((d) => d.id === activeDay) ?? DAYS[0];
  const dayStats = useMemo(() => {
    const onDay = matches.filter((m) => m.day === activeDayObj.id);
    const boys = onDay.filter((m) => m.category === 'boys').length;
    const girls = onDay.filter((m) => m.category === 'girls').length;
    return { total: onDay.length, boys, girls };
  }, [matches, activeDayObj.id]);

  const countdownParts = getCountdownParts(nowMs);
  const spotlight = liveMatches[0] ?? nextMatch;

  return (
    <div className="container">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-media" aria-hidden="true">
          <img
            src="/assets/photos/cricket.jpg"
            alt=""
            width={1170}
            height={1735}
          />
          <div className="hero-photo-wash" />
        </div>

        <div className="hero-inner">
          <div className="hero-copy">
            <p className="hero-kicker">
              <span className="hero-kicker-dot" aria-hidden="true" />
              24–26 December 2026 · Vadodara
            </p>
            <h1 id="home-title" className="hero-headline hero-title-stacked">
              <span className="line">SMJV</span>
              <span className="line accent">YOUTH</span>
              <span className="line outline">FESTIVAL</span>
            </h1>
            <p className="hero-sub">
              Eleven sports. Eight hostel branches. Boys (80 fixtures) and Girls (54 fixtures) across three days in Vadodara.
            </p>
            <CategoryNotice />
            <div className="hero-actions">
              <button type="button" className="btn btn-primary" onClick={() => navigate('fixtures')}>
                Fixtures
              </button>
              <button type="button" className="btn btn-ghost-hero" onClick={() => navigate('rules')}>
                Rules
              </button>
            </div>
          </div>

          <div className="hero-aside">
            <div className="hero-crest">
              <img
                className="hero-crest-img"
                src="/assets/inter-smjv-logo.jpg"
                alt="Shri Mahavira Jaina Vidyalaya — SMJV YOUTH FESTIVAL 2026 Vadodara official crest"
                width={84}
                height={84}
              />
              <div className="hero-crest-copy">
                <span className="hero-crest-eyebrow">Official Crest · Est. 1915</span>
                <strong className="hero-crest-title">Shri Mahavira Jaina Vidyalaya</strong>
              </div>
            </div>

            <div className="hero-countdown" role="group" aria-label="Schedule clock">
              <span className="countdown-chip-label">Schedule clock · IST</span>
              <div className="hero-countdown-tiles" suppressHydrationWarning>
                <div className="countdown-tile">
                  <span className="countdown-tile-val tabular" suppressHydrationWarning>{countdownParts.days}</span>
                  <span className="countdown-tile-label">Days</span>
                </div>
                <div className="countdown-tile">
                  <span className="countdown-tile-val tabular" suppressHydrationWarning>{countdownParts.hours}</span>
                  <span className="countdown-tile-label">Hours</span>
                </div>
                <div className="countdown-tile">
                  <span className="countdown-tile-val tabular" suppressHydrationWarning>{countdownParts.mins}</span>
                  <span className="countdown-tile-label">Minutes</span>
                </div>
                <div className="countdown-tile">
                  <span className="countdown-tile-val tabular" suppressHydrationWarning>{countdownParts.secs}</span>
                  <span className="countdown-tile-label">Seconds</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="today-strip" role="region" aria-label="Day fixture count">
        <span>
          {activeDayObj.short} {activeDayObj.date} · {dayStats.total} matches · Boys {dayStats.boys} · Girls {dayStats.girls}
        </span>
        <button type="button" className="text-link-btn" onClick={() => navigate('fixtures', { day: activeDayObj.id })}>
          View {activeDayObj.short} {activeDayObj.date} draw
        </button>
      </div>

      <section className="home-grid" aria-label="Match centre highlights">
        <div>
          <div className="block-head">
            <h2 className="h2-section">{liveMatches.length > 0 ? 'Live now' : 'Next match'}</h2>
            <button type="button" className="text-link-btn" onClick={() => navigate('live')}>
              Open live
            </button>
          </div>
          {spotlight ? (
            <MaroonMatchCard match={spotlight} />
          ) : (
            <div className="card">
              <strong style={{ display: 'block', fontSize: '16px' }}>Festival complete</strong>
              <p className="caption" style={{ margin: '6px 0 0' }}>
                All 134 scheduled fixtures across 24-26 December have concluded.
              </p>
            </div>
          )}
        </div>

        <div>
          <div className="block-head">
            <h2 className="h2-section">Up next{myTeam ? ` · ${myTeam}` : ''}</h2>
            <button type="button" className="text-link-btn" onClick={() => navigate('fixtures')}>
              All fixtures
            </button>
          </div>
          {upNext.length > 0 ? (
            <div className="match-list">
              {upNext.map((m) => (
                <MatchRow key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <div className="card">
              <p className="caption" style={{ margin: 0 }}>
                No upcoming fixtures remain in this category.
              </p>
            </div>
          )}
        </div>

        <div>
          <div className="block-head">
            <h2 className="h2-section">Rule books</h2>
            <button type="button" className="text-link-btn" onClick={() => navigate('rules')}>
              All rules
            </button>
          </div>
          <div className="stack-sm">
            <div className="card card-compact">
              <strong style={{ display: 'block', fontSize: '15px' }}>Boys rule book (PDF)</strong>
              <p className="caption" style={{ margin: '4px 0 12px' }}>
                Official 8-page PDF covering 8 sports (Carrom, Chess, Cricket, Badminton, TT, Volleyball, Football, Pickleball).
              </p>
              <div className="cluster">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => navigate('rules', { category: 'boys', rulePdf: 'boys' })}
                >
                  View PDF
                </button>
                <a className="btn btn-outline btn-sm" href={BOYS_RULEBOOK_PDF.href} download={BOYS_RULEBOOK_PDF.downloadName}>
                  Download
                </a>
              </div>
            </div>

            <div className="card card-compact">
              <strong style={{ display: 'block', fontSize: '15px' }}>Girls rule book (PDF)</strong>
              <p className="caption" style={{ margin: '4px 0 12px' }}>
                Official 9-page PDF covering all 9 sports (incl. Cricket, Throwball, Tug of War, Kho-Kho).
              </p>
              <div className="cluster">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => navigate('rules', { category: 'girls', rulePdf: 'girls' })}
                >
                  View PDF
                </button>
                <a className="btn btn-outline btn-sm" href={GIRLS_RULEBOOK_PDF.href} download={GIRLS_RULEBOOK_PDF.downloadName}>
                  Download
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section style={{ marginTop: '36px' }} aria-labelledby="division-hub-heading" data-od-id="division-hub-section">
        <div className="block-head" style={{ marginBottom: '16px' }}>
          <div>
            <p className="eyebrow" style={{ marginBottom: '4px' }}>Schedules &amp; rule books</p>
            <h2 id="division-hub-heading" className="h2-section">Explore by division &amp; sport</h2>
          </div>
        </div>
        <div className="division-hub-grid" data-od-id="division-hub-grid">
          {(['boys', 'girls'] as Category[]).map((div) => {
            const divSports = CATEGORY_SPORTS[div];
            const divTotal = matches.filter((m) => m.category === div).length;
            const pdf = div === 'girls' ? GIRLS_RULEBOOK_PDF : BOYS_RULEBOOK_PDF;
            const pageCount = pdf.pages.length;
            const teamsLabel = div === 'girls' ? '5 teams' : '7 teams';
            return (
              <article key={div} className="division-hub-card" data-od-id={`division-card-${div}`}>
                <div className="division-hub-head">
                  <div>
                    <div className="division-hub-title">
                      <h3>{div === 'girls' ? 'Girls division' : 'Boys division'}</h3>
                      <span className={`badge ${div === 'girls' ? 'badge-girls' : 'badge-boys'}`}>
                        {div === 'girls' ? 'Girls' : 'Boys'}
                      </span>
                    </div>
                    <p className="division-hub-meta">
                      {teamsLabel} · {divSports.length} sports · {divTotal} fixtures
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      navigate('fixtures', {
                        category: div,
                        fixtureSport: 'all',
                        day: 'all',
                        venue: 'all',
                        onlyMyTeam: false,
                      })
                    }
                  >
                    All {div === 'girls' ? 'Girls' : 'Boys'} ({divTotal})
                  </button>
                </div>

                <div>
                  <p className="division-hub-label">Schedule by sport</p>
                  <div className="division-sport-grid">
                    {divSports.map((sId) => {
                      const cnt = matches.filter((m) => m.category === div && m.sport === sId).length;
                      const name = SPORTS_BY_ID[sId]?.name ?? sId;
                      return (
                        <button
                          key={sId}
                          type="button"
                          className="division-sport-btn"
                          onClick={() =>
                            navigate('fixtures', {
                              category: div,
                              fixtureSport: sId,
                              day: 'all',
                              venue: 'all',
                              onlyMyTeam: false,
                            })
                          }
                        >
                          <span className="division-sport-left">
                            <SportPictogram sport={sId} />
                            <span className="division-sport-name">{name}</span>
                          </span>
                          <span className="division-sport-count">{cnt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="division-hub-foot">
                  <div className="division-rule-bar">
                    <div className="division-rule-copy">
                      <b>{div === 'girls' ? 'Girls Rule Book PDF' : 'Boys Rule Book PDF'}</b>
                      <span>
                        {pageCount} pages · {divSports.length} sports
                      </span>
                    </div>
                    <div className="division-rule-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => navigate('rules', { category: div, rulePdf: div })}
                      >
                        View PDF
                      </button>
                      <a className="btn btn-outline btn-sm" href={pdf.href} download={pdf.downloadName}>
                        Download
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
