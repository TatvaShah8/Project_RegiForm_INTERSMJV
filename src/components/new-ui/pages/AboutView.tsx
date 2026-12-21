"use client";

import { useState } from 'react';
import { UiIcon } from "@/components/new-ui/Icons";
import { useAppState } from "@/components/new-ui/useAppState";

interface CommitteeMemberSlot {
  slotLabel: string;
  roleLabel: string;
  isHead?: boolean;
}

interface CommitteeTeam {
  id: string;
  code: string;
  title: string;
  members: CommitteeMemberSlot[];
}

const DEFAULT_SLOTS: CommitteeMemberSlot[] = [
  { slotLabel: '02', roleLabel: 'Team member' },
  { slotLabel: '01', roleLabel: 'Team head', isHead: true },
  { slotLabel: '03', roleLabel: 'Team member' },
  { slotLabel: '04', roleLabel: 'Team member' },
];

const NAMED_TEAMS: CommitteeTeam[] = [
  { id: 'team-01', code: 'TEAM 01', title: 'Sports Coordinator', members: DEFAULT_SLOTS },
  { id: 'team-02', code: 'TEAM 02', title: 'General Coordinator', members: DEFAULT_SLOTS },
  { id: 'team-03', code: 'TEAM 03', title: 'Management Coordinator', members: DEFAULT_SLOTS },
];

const PENDING_TEAM_CODES = Array.from({ length: 11 }, (_, idx) => {
  const num = String(idx + 4).padStart(2, '0');
  return `TEAM ${num}`;
});

function formatStep(index: number, total: number): string {
  return `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
}

export function AboutView() {
  const { navigate } = useAppState();
  // Position 1 ("Team head") is expanded by default to match the Figma frame
  const [activeIndices, setActiveIndices] = useState<Record<string, number>>(() => ({
    'team-01': 1,
    'team-02': 1,
    'team-03': 1,
  }));

  const stepTeam = (teamId: string, delta: number, count: number) => {
    setActiveIndices((prev) => {
      const current = prev[teamId] ?? 1;
      const next = (current + delta + count) % count;
      return { ...prev, [teamId]: next };
    });
  };

  const selectMember = (teamId: string, idx: number) => {
    setActiveIndices((prev) => ({ ...prev, [teamId]: idx }));
  };

  return (
    <div className="container about-page" data-od-id="about-view-page">
      <section className="about-hero" aria-labelledby="about-heading" data-od-id="about-hero">
        <div className="about-hero-copy">
          <p className="about-eyebrow">SMJV YOUTH FESTIVAL 2026</p>
          <h1 id="about-heading" className="about-title" data-od-id="about-heading">
            About Us
          </h1>
          <p className="about-lead">
            Meet the teams behind the SMJV Youth Festival. From the first fixture to the
            final medal, they bring the inter-hostel championship to life.
          </p>
          <div className="about-meta-row">
            <span className="about-meta-dot" aria-hidden="true" />
            <span className="about-meta-text">24–26 December 2026 &nbsp;·&nbsp; Vadodara, Gujarat</span>
          </div>
        </div>

        <figure className="about-hero-media" data-od-id="about-hero-media">
          <img
            src="/assets/photos/team-hands.jpg"
            width={1170}
            height={1110}
            alt="Players raising hands together in a team huddle"
            className="about-hero-img"
          />
        </figure>
      </section>

      <div className="about-divider" role="presentation" />

      <section
        className="about-committee"
        aria-labelledby="about-teams-heading"
        data-od-id="about-committee-section"
      >
        <div className="about-committee-head">
          <div className="about-committee-title-group">
            <p className="about-eyebrow">ORGANISING COMMITTEE</p>
            <h2 id="about-teams-heading" className="about-section-title" data-od-id="about-teams-heading">
              Meet the teams
            </h2>
            <p className="about-section-sub">
              Meet the festival’s team heads and members. Official names and portraits
              will be published here once confirmed.
            </p>
          </div>
          <span className="about-teams-pill" data-od-id="about-teams-count-pill">
            14 TEAMS
          </span>
        </div>

        <div className="about-team-stack">
          {NAMED_TEAMS.map((team) => {
            const activeIdx = activeIndices[team.id] ?? 1;
            const total = team.members.length;
            const displayStep = (activeIdx - 1 + total) % total;

            return (
              <article
                key={team.id}
                className="about-team-card"
                aria-labelledby={`${team.id}-title`}
                data-od-id={`about-${team.id}-card`}
              >
                <div className="about-team-card-head">
                  <div className="about-team-meta">
                    <span className="about-eyebrow">{team.code}</span>
                    <h3 id={`${team.id}-title`} className="about-team-title">
                      {team.title}
                    </h3>
                  </div>

                  <div className="about-team-controls" role="group" aria-label={`${team.title} carousel controls`}>
                    <span className="about-team-counter tabular" aria-live="polite">
                      {formatStep(displayStep, total)}
                    </span>
                    <button
                      type="button"
                      className="about-nav-btn about-nav-prev"
                      aria-label={`Previous member in ${team.title}`}
                      onClick={() => stepTeam(team.id, -1, total)}
                      data-od-id={`about-${team.id}-prev`}
                    >
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M10 3.5 5.5 8 10 12.5" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="about-nav-btn about-nav-next"
                      aria-label={`Next member in ${team.title}`}
                      onClick={() => stepTeam(team.id, 1, total)}
                      data-od-id={`about-${team.id}-next`}
                    >
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M6 3.5 10.5 8 6 12.5" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="about-member-strip">
                  {team.members.map((member, idx) => {
                    const isActive = idx === activeIdx;
                    return (
                      <button
                        key={`${team.id}-${member.slotLabel}`}
                        type="button"
                        className={`about-member-slot${isActive ? ' is-active' : ''}`}
                        aria-pressed={isActive}
                        aria-label={`${team.title} ${member.roleLabel} slot ${member.slotLabel}`}
                        onClick={() => selectMember(team.id, idx)}
                        data-od-id={`about-${team.id}-slot-${member.slotLabel}`}
                      >
                        {member.isHead && (
                          <span className="about-head-badge">Team head</span>
                        )}
                        <span className="about-slot-caption">
                          <span className="about-slot-num tabular">{member.slotLabel}</span>
                          <span className="about-slot-note">
                            {isActive ? 'Official photo pending' : member.roleLabel}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}

          <article
            className="about-team-card about-pending-card"
            aria-labelledby="about-pending-title"
            data-od-id="about-pending-teams-card"
          >
            <div className="about-team-card-head">
              <div className="about-team-meta">
                <span className="about-eyebrow">TEAMS 04 – 14</span>
                <h3 id="about-pending-title" className="about-team-title">
                  Remaining committee teams
                </h3>
              </div>
              <span className="about-pending-pill">11 pending</span>
            </div>
            <p className="about-pending-copy">
              The remaining committee team headings, member names, and portraits will be
              published here once confirmed.
            </p>
            <ul className="about-pending-grid">
              {PENDING_TEAM_CODES.map((code) => (
                <li key={code} className="about-pending-item">
                  <span className="about-eyebrow">{code}</span>
                  <span className="about-pending-label">To be announced</span>
                </li>
              ))}
            </ul>
          </article>
        </div>

        <nav className="about-quick-links" aria-label="Festival quick links" data-od-id="about-quick-links">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => navigate('fixtures', { day: 'all' })}
          >
            View schedule
            <UiIcon name="arrowRight" size={15} />
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => navigate('rules')}
          >
            Read rule books
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => navigate('contact')}
          >
            Contact &amp; FAQ
          </button>
        </nav>
      </section>
    </div>
  );
}
