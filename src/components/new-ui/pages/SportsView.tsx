"use client";

import { CATEGORY_SPORTS, type SportId } from "@/data/new-ui/schedule.js";
import { getSportRules } from "@/data/new-ui/rules";
import { PHOTO_SPORT_IDS, SPORTS_BY_ID } from "@/data/new-ui/sports";
import { useAppState } from "@/components/new-ui/useAppState";
import { SportPictogram, UiIcon } from "@/components/new-ui/Icons";
import { CategoryNotice } from "@/components/new-ui/MatchComponents";
import { getActiveIstDay } from "@/utils/new-ui/time";

export function SportsView() {
  const { category, setCategory, matches, nowMs, navigate } = useAppState();
  const sideSports = CATEGORY_SPORTS[category];
  const activeDay = getActiveIstDay(nowMs);

  const photoSports = PHOTO_SPORT_IDS.filter((id) => sideSports.includes(id));
  const listSports = sideSports.filter((id) => !PHOTO_SPORT_IDS.includes(id));

  const countMatches = (sportId: SportId) => {
    const all = matches.filter((m) => m.category === category && m.sport === sportId);
    const todayCount = all.filter((m) => m.day === activeDay).length;
    return { total: all.length, todayCount };
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">ELEVEN SPORTS · SEPARATE TOURNAMENTS</p>
          <h1 className="h1-page">Choose your arena</h1>
          <p className="lead">
            Boys and Girls are separate tournaments. Select a side here; every screen updates to match.
          </p>
        </div>

        <div className="seg-control" role="group" aria-label="Tournament category">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={category === 'boys'}
            onClick={() => setCategory('boys')}
          >
            Boys
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={category === 'girls'}
            onClick={() => setCategory('girls')}
          >
            Girls
          </button>
        </div>
      </div>

      <div className="photo-sports-grid">
        {photoSports.map((id) => {
          const info = SPORTS_BY_ID[id];
          const { total, todayCount } = countMatches(id);
          return (
            <button
              key={id}
              type="button"
              className="sport-photo-tile"
              onClick={() => navigate('sport-detail', { sport: id })}
            >
              {info.photo && (
                <img
                  src={info.photo.src}
                  alt={info.photo.alt}
                  width={info.photo.width}
                  height={info.photo.height}
                  loading="lazy"
                />
              )}
              <div className="tile-wash" aria-hidden="true" />
              <div className="tile-content">
                <span className="tile-tag">{category === 'girls' ? 'Girls' : 'Boys'}</span>
                <h3>{info.name}</h3>
                <p>
                  {total} {total === 1 ? 'match' : 'matches'} ({todayCount} on Day {activeDay.slice(1)})
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="plain-sports-list">
        {listSports.map((id) => {
          const info = SPORTS_BY_ID[id];
          const { total } = countMatches(id);
          return (
            <button
              key={id}
              type="button"
              className="plain-sport-row"
              onClick={() => navigate('sport-detail', { sport: id })}
            >
              <div className="sport-row-left">
                <SportPictogram sport={id} className="sport-pictogram" />
                <div>
                  <strong style={{ display: 'block', fontSize: '16px' }}>{info.name}</strong>
                  <span className="caption">{info.tag} · {info.shortFormat}</span>
                </div>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                <span className="caption tabular" style={{ fontWeight: 700 }}>
                  {total} {total === 1 ? 'match' : 'matches'}
                </span>
                <UiIcon name="arrowRight" size={18} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SportDetailView() {
  const { category, selectedSport, matches, navigate } = useAppState();
  const info = SPORTS_BY_ID[selectedSport];
  const sections = getSportRules(selectedSport, category);
  const sideMatches = matches.filter((m) => m.category === category && m.sport === selectedSport);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <button
            type="button"
            className="text-link-btn"
            onClick={() => navigate('sports')}
            style={{ marginBottom: '8px' }}
          >
            Back to all sports
          </button>
          <p className="eyebrow">{category === 'girls' ? 'Girls tournament' : 'Boys tournament'}</p>
          <h1 className="h1-page">{info.name}</h1>
          <CategoryNotice />
        </div>
        <div className="cluster">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('fixtures', { fixtureSport: selectedSport, day: 'all' })}
          >
            See fixtures ({sideMatches.length})
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => navigate('rules', { ruleTab: selectedSport })}
          >
            Rules
          </button>
        </div>
      </div>

      {info.photo && (
        <div className="hero-photo-frame" style={{ maxHeight: '300px', width: '100%', marginBottom: '24px' }}>
          <img
            src={info.photo.src}
            alt={info.photo.alt}
            width={info.photo.width}
            height={info.photo.height}
            loading="lazy"
          />
          <div className="hero-photo-wash" aria-hidden="true" />
        </div>
      )}

      <div className="two-col">
        <section className="card" aria-label="At a glance">
          <h2 className="h2-section" style={{ marginBottom: '12px' }}>At a glance</h2>
          <dl className="stack-sm" style={{ margin: 0 }}>
            <div>
              <dt className="caption" style={{ fontWeight: 700 }}>Format</dt>
              <dd style={{ margin: '2px 0 0', fontWeight: 700 }}>{info.shortFormat}</dd>
            </div>
            <div>
              <dt className="caption" style={{ fontWeight: 700 }}>Team size</dt>
              <dd style={{ margin: '2px 0 0' }}>{info.teamSize}</dd>
            </div>
            <div>
              <dt className="caption" style={{ fontWeight: 700 }}>How a match is won</dt>
              <dd style={{ margin: '2px 0 0' }}>{info.howWon}</dd>
            </div>
          </dl>
        </section>

        <section className="card" aria-label="Playing conditions">
          <h2 className="h2-section" style={{ marginBottom: '12px' }}>Official rules</h2>
          {sections ? (
            <div className="stack-md">
              {sections.map((sec) => (
                <div key={sec.title}>
                  <strong style={{ display: 'block', fontSize: '14px' }}>{sec.title}</strong>
                  {sec.note && (
                    <p className="caption" style={{ marginTop: '4px', color: 'var(--maroon)', fontWeight: 700 }}>
                      {sec.note}
                    </p>
                  )}
                  <ol style={{ paddingLeft: '18px', margin: '8px 0 0' }} className="stack-sm">
                    {sec.items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          ) : (
            <p className="lead" style={{ marginTop: 0 }}>
              Rules for this sport have not been published yet.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
