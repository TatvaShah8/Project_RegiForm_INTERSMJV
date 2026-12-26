import type { MatchCenterRecord, TeamInningsScore } from "@/lib/match-scoring";
import { extractMatchOutcome } from "@/lib/sport-standings";

function inningsScore(innings: TeamInningsScore) {
  return innings.yetToBat ? "Yet to bat" : `${innings.runs}/${innings.wickets} (${innings.overs} ov)`;
}

export function MatchScoreSnapshot({ match, href }: { match: MatchCenterRecord; href: string }) {
  const sport = match.sport.trim().toUpperCase();
  const outcome = sport === "CRICKET"
    ? {
        matchState: match.cricket.matchState,
        t1Text: inningsScore(match.cricket.team1),
        t2Text: inningsScore(match.cricket.team2),
      }
    : extractMatchOutcome(sport, { ...match });
  const hasScore = outcome.matchState !== "upcoming" && outcome.matchState !== "toss";

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <section className="rounded-3xl border border-fest-border bg-fest-bg p-5 text-fest-deep shadow-lg sm:p-8">
        <p className="text-sm font-semibold">{match.sport} · Match {match.matchNo}</p>
        <h1 className="mt-2 break-words font-display text-3xl sm:text-4xl">
          {match.team1Name} vs {match.team2Name}
        </h1>
        <p className="mt-2 text-sm">{[match.date, match.time, match.venue].filter(Boolean).join(" · ")}</p>
        <p className="mt-6 text-sm font-bold capitalize">{outcome.matchState.replaceAll("_", " ")}</p>
        {hasScore && (
          <dl className="mt-2 grid grid-cols-2 gap-2 sm:gap-4">
            {[[match.team1Name, outcome.t1Text], [match.team2Name, outcome.t2Text]].map(([team, score]) => (
              <div key={team} className="min-w-0 break-words rounded-xl border border-fest-orange/20 p-3 sm:p-4">
                <dt className="text-sm font-semibold">{team}</dt>
                <dd className="mt-1 text-lg font-bold tabular-nums">{score ?? "—"}</dd>
              </div>
            ))}
          </dl>
        )}
        <nav aria-label="Match navigation" className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-sm font-bold">
          <a className="underline underline-offset-4" href={href}>Refresh match</a>
          <a className="underline underline-offset-4" href={`/schedule/${match.division}`}>Back to schedule</a>
        </nav>
      </section>
    </main>
  );
}
