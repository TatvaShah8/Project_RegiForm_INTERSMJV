"use client";

import Link from "next/link";
import type { HydratedMatch } from "@/data/new-ui/results";
import { getNewUiMatchHref } from "@/utils/new-ui/matchLink";
import { SPORTS_BY_ID } from "@/data/new-ui/sports";
import { getTeamCode, HOST_TEAM } from "@/data/new-ui/teams";
import { getTeamLogoSrc } from "@/lib/team-logos";
import { useAppState } from "@/components/new-ui/useAppState";
import { getGoogleCalendarUrl } from "@/utils/new-ui/ics";
import {
  formatAmPm,
  formatReportBy,
  formatTimeRange,
  getMatchStatus,
  statusLabel,
  type MatchStatus,
} from "@/utils/new-ui/time";
import { UiIcon } from "@/components/new-ui/Icons";

export function StatusBadge({ status, winner }: { status: MatchStatus; winner?: string }) {
  const cls =
    status === 'live'
      ? 'badge badge-live'
      : status === 'upcoming'
        ? 'badge badge-upcoming'
        : status === 'ended'
          ? 'badge badge-ended'
          : 'badge badge-awaited';
  return (
    <span className={cls}>
      {status === 'live' && <span className="live-dot" aria-hidden="true" />}
      {status === "ended" && winner ? `Winner: ${winner}` : statusLabel(status)}
    </span>
  );
}

export function TeamCircle({ name, small }: { name: string; small?: boolean }) {
  const isHost = name === HOST_TEAM;
  const logoSrc = getTeamLogoSrc(name);
  if (logoSrc) {
    const px = small ? 28 : 42;
    return (
      <img
        src={logoSrc}
        alt={name}
        width={px}
        height={px}
        className={`team-circle${isHost ? ' is-host' : ''}${small ? ' team-circle-sm' : ''}`}
        style={{
          objectFit: 'cover',
          background: '#ffffff',
          padding: 0,
        }}
      />
    );
  }
  return (
    <span
      className={`team-circle${isHost ? ' is-host' : ''}${small ? ' team-circle-sm' : ''}`}
      aria-hidden="true"
    >
      {getTeamCode(name)}
    </span>
  );
}

export function CategoryNotice() {
  const { category, navigate } = useAppState();
  return (
    <p className="category-banner">
      <span>Showing: {category === 'girls' ? 'Girls' : 'Boys'}</span>
      <span aria-hidden="true">·</span>
      <button
        type="button"
        className="text-link-btn"
        onClick={() => navigate('sports')}
      >
        Change in Sports
      </button>
    </p>
  );
}

export function MaroonMatchCard({
  match,
  headingLabel,
  showScoreNote,
}: {
  match: HydratedMatch;
  headingLabel?: string;
  showScoreNote?: boolean;
}) {
  const { nowMs, navigate } = useAppState();
  const status = getMatchStatus(match, nowMs);
  const sportName = SPORTS_BY_ID[match.sport]?.name ?? match.sport;
  const catLabel = match.category === 'girls' ? 'Girls' : 'Boys';
  const topLabel =
    headingLabel ??
    `${status === 'live' ? 'LIVE' : statusLabel(status)} · ${sportName.toUpperCase()} · ${catLabel.toUpperCase()} · ${match.venue}`;

  const matchHref = getNewUiMatchHref(match);

  return (
    <article className="maroon-card" aria-label={`${match.a} vs ${match.b}`}>
      <Link
        href={matchHref}
        style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
      >
        <div className="maroon-card-top">
          <span className="maroon-kicker">
            {status === 'live' && <span className="live-dot" aria-hidden="true" />}
            {topLabel}
          </span>
          <span className="maroon-kicker tabular">{formatTimeRange(match.time, match.end)}</span>
        </div>

        <div className="team-line">
          <div className="team-id">
            <TeamCircle name={match.a} />
            <span className="team-name-lg">{match.a}</span>
          </div>
          {match.score ? (
            <span className="maroon-score">{match.score.split(/ - | vs /)[0]?.trim()}</span>
          ) : (
            <span className="maroon-score">{formatAmPm(match.time)}</span>
          )}
        </div>

        <div className="team-line">
          <div className="team-id">
            <TeamCircle name={match.b} />
            <span className="team-name-lg">{match.b}</span>
          </div>
          {match.score ? (
            <span className="maroon-score">{match.score.split(/ - | vs /)[1]?.trim() ?? ''}</span>
          ) : (
            <span className="maroon-kicker">{match.stage}</span>
          )}
        </div>
      </Link>

      <div
        style={{
          marginTop: '14px',
          paddingTop: '12px',
          borderTop: '1px solid rgba(246, 238, 221, 0.22)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <span style={{ fontSize: '12px', color: 'var(--gold-soft)' }}>
          {match.score
            ? match.winner ? `Winner: ${match.winner}` : match.note || (status === 'ended' ? 'Final result' : 'Live score')
            : showScoreNote
              ? `Score updates when entered by the organisers · ${formatReportBy(match.time)}`
              : `${formatReportBy(match.time)} · ${match.venue}`}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Link
            href={matchHref}
            className="text-link-btn"
            style={{ color: 'var(--gold-soft)', textDecoration: 'none', fontWeight: 700 }}
          >
            Open match →
          </Link>
          <button
            type="button"
            className="text-link-btn"
            style={{ color: 'var(--on-maroon)' }}
            onClick={() => navigate('rules', { ruleTab: match.sport })}
          >
            {sportName} rules
          </button>
        </div>
      </div>
    </article>
  );
}

export function MatchRow({
  match,
  showCalendar = false,
}: {
  match: HydratedMatch;
  showCalendar?: boolean;
}) {
  const {
    nowMs,
    reminders,
    autoReminderIds,
    toggleReminder,
    notificationPermission,
    requestNotificationPermission,
    navigate,
    announce,
  } = useAppState();
  const status = getMatchStatus(match, nowMs);
  const sportName = SPORTS_BY_ID[match.sport]?.name ?? match.sport;
  const reminded = reminders.has(match.id);
  const isAutoReminded = autoReminderIds.has(match.id);
  const isPast = status === 'ended' || status === 'result_awaited';
  const matchHref = getNewUiMatchHref(match);

  return (
    <article className={`match-row${isPast ? ' is-past' : ''}`}>
      <div className="match-time-col">
        <span className="match-time-range">{formatTimeRange(match.time, match.end)}</span>
        <span className="match-id-stage">
          {match.id} · {match.stage}
        </span>
      </div>

      <div className="match-main-col">
        <Link
          href={matchHref}
          style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}
          className="group"
        >
          <div className={`match-teams${match.tbd ? ' is-tbd' : ''} group-hover:underline`}>
            {match.a} <span style={{ fontWeight: 400 }}>v</span> {match.b}
          </div>
          <div className="match-meta">
            {sportName} · {match.venue}
            {match.tbd && ' · Teams decided after the league'}
            {(status === 'live' || status === 'upcoming') && ` · ${formatReportBy(match.time)}`}
            {match.score && ` · Score: ${match.score}`}
          </div>
        </Link>
        {reminded && (
          <div className="caption" style={{ marginTop: '4px', color: 'var(--maroon)', fontWeight: 700, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <span>{isAutoReminded ? `Auto-reminder (${sportName}) ·` : 'Saved ·'}</span>
            <a
              href={getGoogleCalendarUrl(match)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => announce(`Opening Google Calendar for ${match.a} v ${match.b}.`)}
              style={{ color: 'var(--maroon)', textDecoration: 'underline', fontWeight: 700 }}
            >
              Add to Google Calendar →
            </a>
          </div>
        )}
      </div>

      <div className="match-right-col">
        <StatusBadge status={status} winner={match.winner} />
        <button
          type="button"
          className="row-action-btn"
          aria-pressed={reminded}
          aria-label={reminded ? `Remove reminder for ${match.a} v ${match.b}` : `Remind me for ${match.a} v ${match.b} in Google Calendar`}
          onClick={() => {
            toggleReminder(match.id);
            if (!reminded) {
              if (notificationPermission === 'default') {
                void requestNotificationPermission();
              }
              window.open(getGoogleCalendarUrl(match), '_blank', 'noopener,noreferrer');
            }
          }}
        >
          <UiIcon name="bell" size={16} />
          <span>{reminded ? 'Saved' : 'Remind'}</span>
        </button>
        <button
          type="button"
          className="text-link-btn"
          style={{ paddingInline: '6px', minHeight: '44px' }}
          onClick={() => navigate('rules', { ruleTab: match.sport })}
        >
          Rules
        </button>
      </div>
    </article>
  );
}
