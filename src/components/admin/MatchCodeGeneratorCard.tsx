"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, RefreshCw, ExternalLink, Copy, Check, Radio, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { buildMatchSlug, parseVsTeams } from "@/lib/match-scoring";
import type { DivisionScope } from "@/lib/admin-access";
import type { ScheduleDay } from "@/lib/schedule";

interface FixtureChoice {
  sport: string;
  matchSlug: string;
  label: string;
}

export function MatchCodeGeneratorCard({
  getToken,
}: {
  getToken: () => Promise<string>;
}) {
  const { toast } = useToast();
  const [division, setDivision] = React.useState<DivisionScope>("boys");
  const [sportFilter, setSportFilter] = React.useState<string>("CHESS");
  const [fixtures, setFixtures] = React.useState<FixtureChoice[]>([]);
  const [selectedSlug, setSelectedSlug] = React.useState("");
  const [code, setCode] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [streamUrl, setStreamUrl] = React.useState("");
  const [savingStream, setSavingStream] = React.useState(false);
  const [inaugStatus, setInaugStatus] = React.useState<"upcoming" | "live" | "completed">("upcoming");
  const [inaugUrl, setInaugUrl] = React.useState("");
  const [savingInaug, setSavingInaug] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/schedule?division=${division}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const days: ScheduleDay[] = data?.days ?? [];
        const list: FixtureChoice[] = [];
        for (const d of days) {
          for (const s of d.sports) {
            if (s.name.trim().toUpperCase() !== sportFilter) continue;
            for (const m of s.matches) {
              for (const p of m.pairings) {
                const parsed = parseVsTeams(p.label);
                if (!parsed) continue;
                list.push({
                  sport: s.name,
                  matchSlug: buildMatchSlug(parsed.team1, parsed.team2, m.no),
                  label: `${d.day} · Match ${m.no} (${m.time}): ${parsed.team1} VS ${parsed.team2}`,
                });
              }
            }
          }
        }
        setFixtures(list);
        setSelectedSlug(list[0]?.matchSlug ?? "");
        setCode(null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [division, sportFilter]);

  React.useEffect(() => {
    if (!selectedSlug) {
      setCode(null);
      setStreamUrl("");
      return;
    }
    let active = true;
    getToken()
      .then((token) =>
        Promise.all([
          fetch(
            `/api/admin/scoring/code?division=${division}&sport=${encodeURIComponent(sportFilter)}&matchSlug=${encodeURIComponent(selectedSlug)}`,
            { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
          ).then((r) => (r.ok ? r.json() : null)),
          fetch(
            `/api/admin/scoring?division=${division}&sport=${encodeURIComponent(sportFilter)}&matchSlug=${encodeURIComponent(selectedSlug)}`,
            { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
          ).then((r) => (r.ok ? r.json() : null)),
        ])
      )
      .then(([codeData, matchData]) => {
        if (!active) return;
        setCode(codeData?.code ?? null);
        setStreamUrl(matchData?.match?.streamUrl ?? "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [division, getToken, selectedSlug, sportFilter]);

  React.useEffect(() => {
    fetch("/api/inauguration", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setInaugStatus(d.status || "upcoming");
        setInaugUrl(d.streamUrl || "");
      })
      .catch(() => {});
  }, []);

  const handleSaveInauguration = async () => {
    setSavingInaug(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/inauguration", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: inaugStatus,
          streamUrl: inaugUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save inauguration stream");
      toast({
        title: "INAUGURATION STREAM UPDATED",
        description: `Status: ${data.status.toUpperCase()} · /inauguration updated.`,
      });
    } catch (err) {
      toast({
        title: "ERROR",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setSavingInaug(false);
    }
  };

  const handleSaveStream = async () => {
    if (!selectedSlug) return;
    setSavingStream(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/scoring", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          division,
          sport: sportFilter,
          matchSlug: selectedSlug,
          streamUrl: streamUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save live stream URL");
      setStreamUrl(data.match?.streamUrl ?? "");
      toast({
        title: "LIVE STREAM UPDATED",
        description: streamUrl.trim()
          ? "Live stream URL saved for this match."
          : "Live stream URL cleared.",
      });
    } catch (err) {
      toast({
        title: "STREAM SAVE ERROR",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setSavingStream(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedSlug) return;
    setBusy(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/scoring/code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          division,
          sport: sportFilter,
          matchSlug: selectedSlug,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate code");
      setCode(data.code);
      toast({
        title: "6-DIGIT MATCH CODE READY",
        description: `Share code ${data.code} with the match scorer.`,
      });
    } catch (err) {
      toast({
        title: "CODE ERROR",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-fest-orange" />
          <div>
            <h3 className="font-display text-base uppercase text-fest-deep">
              Scorer 6-Digit Match Unlock Code
            </h3>
            <p className="text-xs text-fest-label">
              Generate a 6-digit code for any match. Scorers must enter this code on the Scorer Portal.
            </p>
          </div>
        </div>
        <Link
          href="/sc-9f3a-7b2e-match-scorer-48kP6"
          target="_blank"
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--maroon)] px-3 py-1.5 font-display text-xs uppercase text-white"
        >
          Open Scorer Portal <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-2.5 md:grid-cols-[120px_170px_1fr_auto_auto]">
        <select
          value={division}
          onChange={(e) => {
            const nextDivision = e.target.value as DivisionScope;
            setDivision(nextDivision);
            if (nextDivision === "boys" && (sportFilter === "TUG OF WAR" || sportFilter === "THROW BALL" || sportFilter === "KHO-KHO")) {
              setSportFilter("CHESS");
            }
            if (nextDivision === "girls" && (sportFilter === "FOOTBALL" || sportFilter === "VOLLEYBALL")) {
              setSportFilter("CHESS");
            }
          }}
          className="rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-bold uppercase"
        >
          <option value="boys">Boys</option>
          <option value="girls">Girls</option>
        </select>

        <select
          value={sportFilter}
          onChange={(e) => setSportFilter(e.target.value)}
          className="rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-bold uppercase"
        >
          <option value="CHESS">Chess</option>
          <option value="CARROM">Carrom</option>
          <option value="PICKLE BALL">Pickleball</option>
          <option value="TABLE TENNIS">Table Tennis</option>
          <option value="BADMINTON">Badminton</option>
          <option value="CRICKET">Cricket</option>
          {division === "boys" && (
            <>
              <option value="FOOTBALL">Football</option>
              <option value="VOLLEYBALL">Volleyball</option>
            </>
          )}
          {division === "girls" && (
            <>
              <option value="TUG OF WAR">Tug of War</option>
              <option value="THROW BALL">Throwball</option>
              <option value="KHO-KHO">Kho-Kho</option>
            </>
          )}
        </select>

        <select
          value={selectedSlug}
          onChange={(e) => setSelectedSlug(e.target.value)}
          className="rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-semibold"
        >
          {fixtures.length === 0 ? (
            <option value="">No fixtures found</option>
          ) : (
            fixtures.map((f) => (
              <option key={f.matchSlug} value={f.matchSlug}>
                {f.label}
              </option>
            ))
          )}
        </select>

        <div className="flex items-center gap-2 rounded-xl border border-fest-border bg-white px-3 py-1.5">
          <span className="font-mono text-base font-bold tracking-[0.2em] text-fest-deep">
            {code || "------"}
          </span>
          {code && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(code).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="text-fest-orange"
              title="Copy 6-digit code"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={busy || !selectedSlug}
          onClick={handleGenerate}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2 font-display text-xs uppercase text-fest-ink shadow-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
          {code ? "Regenerate" : "Generate Code"}
        </button>
      </div>

      {/* Live Stream URL Control (Command Center only) */}
      <div className="mt-3 flex flex-col gap-2 border-t border-amber-300/50 pt-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-fest-deep shrink-0">
          <Radio className="h-4 w-4 text-rose-600" />
          <span>Live Stream URL</span>
        </div>
        <input
          type="url"
          value={streamUrl}
          onChange={(e) => setStreamUrl(e.target.value)}
          disabled={!selectedSlug}
          placeholder="https://www.youtube.com/live/..."
          className="w-full min-w-0 flex-1 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs text-black placeholder:text-slate-400 outline-none focus:border-fest-orange disabled:bg-slate-100"
        />
        <button
          type="button"
          disabled={savingStream || !selectedSlug}
          onClick={() => void handleSaveStream()}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--maroon)] px-4 py-2 font-display text-xs uppercase text-white shadow-xs disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {savingStream ? "Saving..." : "Save Stream"}
        </button>
      </div>

      {/* Inauguration Ceremony Stream Control */}
      <div className="mt-3 flex flex-col gap-2 border-t border-amber-300/50 pt-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-fest-deep shrink-0">
          <Radio className="h-4 w-4 text-amber-600" />
          <span>Inauguration (/inauguration)</span>
        </div>
        <select
          value={inaugStatus}
          onChange={(e) => setInaugStatus(e.target.value as "upcoming" | "live" | "completed")}
          className="rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-bold uppercase text-black"
        >
          <option value="upcoming">Upcoming</option>
          <option value="live">Live</option>
          <option value="completed">Completed</option>
        </select>
        <input
          type="url"
          value={inaugUrl}
          onChange={(e) => setInaugUrl(e.target.value)}
          placeholder="https://www.youtube.com/live/..."
          className="w-full min-w-0 flex-1 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs text-black placeholder:text-slate-400 outline-none focus:border-fest-orange"
        />
        <button
          type="button"
          disabled={savingInaug}
          onClick={() => void handleSaveInauguration()}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--maroon)] px-4 py-2 font-display text-xs uppercase text-white shadow-xs disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {savingInaug ? "Saving..." : "Save Inauguration"}
        </button>
      </div>
    </div>
  );
}
