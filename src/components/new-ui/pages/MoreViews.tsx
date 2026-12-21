"use client";

import { CONTACTS, FAQ, SYSTEM_NOTICES, VADODARA_LANDMARKS } from "@/data/new-ui/content";
import { SCHEDULE_VENUES } from "@/data/new-ui/schedule.js";
import { useAppState } from "@/components/new-ui/useAppState";
import { formatIstTimestamp } from "@/utils/new-ui/time";

export function VenuesView() {
  const { navigate } = useAppState();
  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Venues &amp; stay</p>
          <h1 className="h1-page">Venues and stay</h1>
          <p className="lead">
            Venue codes below come directly from the official schedule. Ground, stay and hostel addresses will be announced.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '20px' }}>
        <strong style={{ display: 'block', fontSize: '15px' }}>Ground, stay and hostel addresses will be announced.</strong>
        <p className="caption" style={{ margin: '4px 0 0' }}>
          No street addresses or hostel room assignments have been published yet.
        </p>
      </div>

      <div className="standings-grid">
        {SCHEDULE_VENUES.map((v) => (
          <div key={v.id} className="card card-compact" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <strong style={{ fontSize: '15px' }}>{v.id} · {v.kind}</strong>
              <p className="caption" style={{ margin: '2px 0 0' }}>Code from official schedule</p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => navigate('fixtures', { venue: v.id, day: 'all' })}
            >
              Matches
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MealsView() {
  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Hospitality</p>
          <h1 className="h1-page">Meals</h1>
        </div>
      </div>
      <div className="card">
        <h2 className="h2-section">Meal timings will be announced.</h2>
        <p className="lead">
          Breakfast, lunch, and dinner timings for participating hostels have not been supplied yet.
        </p>
      </div>
    </div>
  );
}

export function ExploreView() {
  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Vadodara</p>
          <h1 className="h1-page">Explore Vadodara</h1>
          <p className="lead">
            Public landmarks in the host city. Opening hours, distances, and entry fees are not listed here.
          </p>
        </div>
      </div>
      <div className="stack-sm">
        {VADODARA_LANDMARKS.map((lm) => (
          <div key={lm.name} className="card card-compact">
            <strong style={{ display: 'block', fontSize: '15px' }}>{lm.name}</strong>
            <span className="caption">{lm.note}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactView() {
  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">Help &amp; emergency</p>
          <h1 className="h1-page">Contact and FAQ</h1>
          <p className="lead">
            Organiser contact numbers have not been published yet. For emergencies anywhere in India, call 112.
          </p>
        </div>
      </div>

      <div className="two-col">
        <section className="card" aria-label="Contact roles">
          <h2 className="h2-section" style={{ marginBottom: '12px' }}>Desks and emergency</h2>
          <div className="match-list">
            {CONTACTS.map((c) => (
              <div key={c.role} style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' }}>
                  <strong style={{ fontSize: '15px' }}>{c.role}</strong>
                  {c.contact === '112' ? (
                    <a href="tel:112" style={{ fontWeight: 800, fontSize: '16px' }}>112</a>
                  ) : (
                    <span className="caption" style={{ fontWeight: 700 }}>{c.contact}</span>
                  )}
                </div>
                <p className="caption" style={{ margin: '4px 0 0' }}>{c.note}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="card" aria-label="Frequently asked questions">
          <h2 className="h2-section" style={{ marginBottom: '12px' }}>Frequently asked</h2>
          <div className="stack-sm">
            {FAQ.map((item) => (
              <details key={item.q} style={{ borderBottom: '1px solid var(--line)', paddingBottom: '10px' }}>
                <summary style={{ fontWeight: 700, cursor: 'pointer', minHeight: '44px', display: 'flex', alignItems: 'center' }}>
                  {item.q}
                </summary>
                <p className="caption" style={{ margin: '4px 0 0' }}>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function UpdatesView() {
  const { resultsPayload, navigate } = useAppState();
  const liveNotices = resultsPayload.notices;

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <p className="eyebrow">System &amp; schedule notices</p>
          <h1 className="h1-page">Updates</h1>
          <p className="lead">
            Verified notices from the bundled schedule, rule book, and live results file.
          </p>
        </div>
      </div>

      <div className="stack-sm">
        {liveNotices.map((n) => (
          <div key={n.id} className="card card-compact">
            <span className="caption tabular" style={{ fontWeight: 700 }}>{formatIstTimestamp(n.time)}</span>
            <strong style={{ display: 'block', fontSize: '15px', marginTop: '2px' }}>{n.title}</strong>
            <p className="caption" style={{ margin: '4px 0 0' }}>{n.body}</p>
          </div>
        ))}

        {SYSTEM_NOTICES.map((sys) => (
          <div key={sys.id} className="card card-compact" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <div>
              <span className="caption" style={{ fontWeight: 700 }}>{sys.time}</span>
              <strong style={{ display: 'block', fontSize: '15px', marginTop: '2px' }}>{sys.title}</strong>
              <p className="caption" style={{ margin: '4px 0 0' }}>{sys.body}</p>
            </div>
            {sys.actionView && sys.actionLabel && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => navigate(sys.actionView!)}
              >
                {sys.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
