"use client";

import { beginScoreSave } from "@/lib/score-save";
import * as React from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Minus,
  Plus,
  QrCode,
  RotateCcw,
  Timer,
  Trophy,
  UserCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  computeVolleyballTotals,
  type MatchCenterRecord,
  type MatchPlayerEntry,
  type VolleyballMatchState,
  type VolleyballScoreData,
  type VolleyballSetEntry,
} from "@/lib/match-scoring";

interface VolleyballScorerSectionProps {
  match: MatchCenterRecord;
  setMatch: React.Dispatch<React.SetStateAction<MatchCenterRecord | null>>;
  unlockedCode: string;
  getToken: () => Promise<string>;
  saving: boolean;
  setSaving: React.Dispatch<React.SetStateAction<boolean>>;
  cameraOn: boolean;
  startCamera: () => void;
  stopCamera: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  scanTargetTeam: "team1" | "team2";
  setScanTargetTeam: React.Dispatch<React.SetStateAction<"team1" | "team2">>;
  registerScanHandler: (fn: (raw: string) => void) => void;
}

function makeDefaultSets(maxSets: 3 | 5): VolleyballSetEntry[] {
  return Array.from({ length: maxSets }, (_, idx) => ({
    setNo: (idx + 1) as 1 | 2 | 3 | 4 | 5,
    status: "pending",
    team1Points: 0,
    team2Points: 0,
    servingSide: idx % 2 === 0 ? "team1" : "team2",
    team1TimeoutUsed: false,
    team2TimeoutUsed: false,
    winner: "pending",
    team1Playing: [],
    team2Playing: [],
  }));
}

function resolveSetWinner(
  p1: number,
  p2: number,
  targetPoints: 15 | 25
): "pending" | "team1" | "team2" {
  if (p1 >= targetPoints && p1 - p2 >= 2) return "team1";
  if (p2 >= targetPoints && p2 - p1 >= 2) return "team2";
  return "pending";
}

export function VolleyballScorerSection({
  match,
  setMatch,
  unlockedCode,
  getToken,
  saving,
  setSaving,
  cameraOn,
  startCamera,
  stopCamera,
  videoRef,
  canvasRef,
  scanTargetTeam,
  setScanTargetTeam,
  registerScanHandler,
}: VolleyballScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [activeSetIdx, setActiveSetIdx] = React.useState<number>(0);

  const volleyball: VolleyballScoreData = match.volleyball ?? {
    matchState: "upcoming",
    isFinal: false,
    maxSets: 3,
    targetPoints: 15,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    sets: makeDefaultSets(3),
    summaryNote: "",
  };

  const saveVolleyballState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      if (!nextMatch.volleyball) return;
      const save = beginScoreSave(nextMatch.matchKey);
      setSaving(true);
      try {
        await save.ready;
        if (!save.latest()) return;
        const token = await getToken();
        const res = await fetch("/api/scorer/volleyball", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            division: nextMatch.division,
            sport: nextMatch.sport,
            matchSlug: nextMatch.matchSlug,
            code: unlockedCode,
            venue: nextMatch.venue || "",
            streamUrl: nextMatch.streamUrl || "",
            volleyball: nextMatch.volleyball,
          }),
        });
        const data = await res.json();
        if (!save.latest()) return;
        if (!res.ok) throw new Error(data.error || "Failed to save Volleyball score");
        if (data.match) setMatch(current => current?.matchKey === nextMatch.matchKey ? data.match : current);
      } catch (e) {
        toast({
          title: "Save failed",
          description: e instanceof Error ? e.message : "Could not save",
          variant: "destructive",
        });
      } finally {
        if (save.latest()) setSaving(false);
        save.finish();
      }
    },
    [getToken, setMatch, setSaving, toast, unlockedCode]
  );

  const handleQrPayload = React.useCallback(
    async (raw: string) => {
      if (scanningPlayer) return;
      setScanningPlayer(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/scorer/verify-player", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            division: match.division,
            sport: match.sport,
            matchSlug: match.matchSlug,
            code: unlockedCode,
            team: scanTargetTeam,
            passId: raw,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not verify player QR");

        const verified: MatchPlayerEntry = data.player;
        const field =
          scanTargetTeam === "team1" ? "team1VerifiedPlayers" : "team2VerifiedPlayers";
        const currentList = volleyball[field] ?? [];
        if (currentList.some((p) => p.name === verified.name)) {
          toast({
            title: "Already verified",
            description: `${verified.name} is already scanned.`,
          });
          return;
        }
        if (currentList.length >= 10) {
          toast({
            title: "Squad full",
            description: "Maximum 10 verified players allowed.",
            variant: "destructive",
          });
          return;
        }
        const updatedVb: VolleyballScoreData = {
          ...volleyball,
          [field]: [...currentList, verified],
        };
        await saveVolleyballState({ ...match, volleyball: updatedVb });
        toast({
          title: "Player Verified",
          description: `${verified.name} added to ${scanTargetTeam === "team1" ? match.team1Name : match.team2Name}.`,
        });
      } catch (e) {
        toast({
          title: "Verification failed",
          description: e instanceof Error ? e.message : "Invalid QR",
          variant: "destructive",
        });
      } finally {
        setScanningPlayer(false);
      }
    },
    [getToken, match, saveVolleyballState, scanTargetTeam, scanningPlayer, toast, unlockedCode, volleyball]
  );

  React.useEffect(() => {
    registerScanHandler(handleQrPayload);
  }, [handleQrPayload, registerScanHandler]);

  const updateVolleyball = (updater: (prev: VolleyballScoreData) => VolleyballScoreData) => {
    const nextVb = updater(volleyball);
    setMatch({ ...match, volleyball: nextVb });
    return nextVb;
  };

  const toggleFormat = async (isFinal: boolean) => {
    const maxSets: 3 | 5 = isFinal ? 5 : 3;
    const targetPoints: 15 | 25 = 15;
    const baseSets = makeDefaultSets(maxSets);
    const mergedSets = baseSets.map((s, idx) => volleyball.sets[idx] ?? s);
    setActiveSetIdx((prev) => Math.min(prev, maxSets - 1));
    const next = updateVolleyball((p) => ({
      ...p,
      isFinal,
      maxSets,
      targetPoints,
      sets: mergedSets,
    }));
    await saveVolleyballState({ ...match, volleyball: next });
  };

  const activeSet: VolleyballSetEntry =
    volleyball.sets[activeSetIdx] ?? volleyball.sets[0];

  const togglePlayerInSet = (side: "team1" | "team2", player: MatchPlayerEntry) => {
    const key = side === "team1" ? "team1Playing" : "team2Playing";
    const cur = activeSet[key];
    const exists = cur.some((p) => p.name === player.name);
    let nextPlayers: MatchPlayerEntry[];
    if (exists) {
      nextPlayers = cur.filter((p) => p.name !== player.name);
    } else {
      if (cur.length >= 6) {
        toast({
          title: "Playing 6 limit",
          description: "Maximum 6 active players on court per team.",
          variant: "destructive",
        });
        return;
      }
      nextPlayers = [...cur, player];
    }
    const next = updateVolleyball((prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) =>
        idx === activeSetIdx ? { ...s, [key]: nextPlayers } : s
      ),
    }));
    void saveVolleyballState({ ...match, volleyball: next });
  };

  const copySet1Lineup = () => {
    if (activeSetIdx === 0) return;
    const set1 = volleyball.sets[0];
    const next = updateVolleyball((prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) =>
        idx === activeSetIdx
          ? { ...s, team1Playing: set1.team1Playing, team2Playing: set1.team2Playing }
          : s
      ),
    }));
    void saveVolleyballState({ ...match, volleyball: next });
  };

  const adjustPoints = (side: "team1" | "team2", delta: 1 | -1) => {
    const setsNeeded = volleyball.maxSets === 5 ? 3 : 2;
    const next = updateVolleyball((prev) => {
      const sets = prev.sets.map((s, idx) => {
        if (idx !== activeSetIdx) return s;
        const p1 = Math.max(0, s.team1Points + (side === "team1" ? delta : 0));
        const p2 = Math.max(0, s.team2Points + (side === "team2" ? delta : 0));
        const winner = resolveSetWinner(p1, p2, 15);
        return {
          ...s,
          team1Points: p1,
          team2Points: p2,
          servingSide: delta > 0 ? side : s.servingSide,
          winner,
          status: winner !== "pending" ? ("completed" as const) : ("live" as const),
        };
      });
      const totals = computeVolleyballTotals(sets);
      const matchCompleted =
        totals.team1Sets >= setsNeeded || totals.team2Sets >= setsNeeded;
      return {
        ...prev,
        targetPoints: 15,
        matchState: matchCompleted
          ? "completed"
          : prev.matchState === "upcoming" || prev.matchState === "toss"
          ? "live"
          : prev.matchState,
        sets,
      };
    });
    void saveVolleyballState({ ...match, volleyball: next });
  };

  const setWinnerManual = async (winner: "pending" | "team1" | "team2") => {
    const next = updateVolleyball((prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) =>
        idx === activeSetIdx
          ? { ...s, winner, status: winner !== "pending" ? "completed" : "live" }
          : s
      ),
    }));
    await saveVolleyballState({ ...match, volleyball: next });
  };

  const totals = computeVolleyballTotals(volleyball.sets);

  return (
    <div className="space-y-5">
      {/* Header & Format Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
            Boys Volleyball · Best of {volleyball.maxSets} Sets ({volleyball.targetPoints} Pts)
          </p>
          <p className="text-sm font-bold text-fest-deep">
            {match.team1Name} ({totals.team1Sets}) — ({totals.team2Sets}) {match.team2Name}
            <span className="ml-2 font-mono text-xs font-normal text-fest-label">
              · Total Pts: {totals.team1Points}–{totals.team2Points}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => toggleFormat(false)}
            className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
              !volleyball.isFinal
                ? "bg-fest-orange text-white"
                : "border border-fest-border bg-fest-cream/50 text-fest-deep"
            }`}
          >
            League / SF (Bo3 · 15 pts)
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => toggleFormat(true)}
            className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
              volleyball.isFinal
                ? "bg-fest-orange text-white"
                : "border border-fest-border bg-fest-cream/50 text-fest-deep"
            }`}
          >
            Final (Bo5 · 15 pts)
          </button>
        </div>
      </div>

      {/* Match Status & Toss */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
          <p className="mb-2 font-mono text-xs font-bold uppercase tracking-wider text-fest-label">
            Match Status
          </p>
          <div className="flex flex-wrap gap-2">
            {(["upcoming", "toss", "live", "completed"] as VolleyballMatchState[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={async () => {
                  const next = updateVolleyball((p) => ({ ...p, matchState: st }));
                  await saveVolleyballState({ ...match, volleyball: next });
                }}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                  volleyball.matchState === st
                    ? "bg-fest-deep text-white"
                    : "border border-fest-border bg-fest-cream/40 text-fest-deep"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
          <p className="mb-2 font-mono text-xs font-bold uppercase tracking-wider text-fest-label">
            Toss Result
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={volleyball.tossWinner || ""}
              onChange={(e) =>
                updateVolleyball((p) => ({ ...p, tossWinner: e.target.value || undefined }))
              }
              className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
            >
              <option value="">Toss Winner...</option>
              <option value={match.team1Name}>{match.team1Name}</option>
              <option value={match.team2Name}>{match.team2Name}</option>
            </select>
            <select
              value={volleyball.tossDecision || "serve"}
              onChange={(e) =>
                updateVolleyball((p) => ({
                  ...p,
                  tossDecision: e.target.value as "serve" | "receive" | "side",
                }))
              }
              className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
            >
              <option value="serve">Elected to Serve</option>
              <option value="receive">Elected to Receive</option>
              <option value="side">Chose Court Side</option>
            </select>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveVolleyballState({ ...match, volleyball })}
              className="rounded-lg bg-fest-orange px-3 py-1.5 font-mono text-xs font-bold text-white"
            >
              Save Toss
            </button>
          </div>
        </div>
      </div>

      {/* Squad QR Scanner */}
      <div className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-fest-orange" />
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-fest-deep">
              Verify Squad QR (6 Playing + 4 Extra = 10 Players)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScanTargetTeam("team1")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                scanTargetTeam === "team1"
                  ? "bg-fest-orange text-white"
                  : "border border-fest-border text-fest-deep"
              }`}
            >
              {match.team1Name} ({volleyball.team1VerifiedPlayers.length}/10)
            </button>
            <button
              type="button"
              onClick={() => setScanTargetTeam("team2")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                scanTargetTeam === "team2"
                  ? "bg-fest-orange text-white"
                  : "border border-fest-border text-fest-deep"
              }`}
            >
              {match.team2Name} ({volleyball.team2VerifiedPlayers.length}/10)
            </button>
            <button
              type="button"
              onClick={cameraOn ? stopCamera : startCamera}
              className="inline-flex items-center gap-1 rounded-lg border border-fest-border bg-fest-cream/50 px-2.5 py-1 text-xs font-bold text-fest-deep"
            >
              {cameraOn ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
              {cameraOn ? "Stop Cam" : "Scan QR"}
            </button>
          </div>
        </div>

        {cameraOn && (
          <div className="mb-3 overflow-hidden rounded-lg border border-fest-border bg-black">
            <video ref={videoRef} className="max-h-56 w-full object-cover" playsInline muted />
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={manualPass}
            onChange={(e) => setManualPass(e.target.value)}
            placeholder="Paste pass code / GR / QR payload..."
            className="flex-1 rounded-lg border border-fest-border px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            disabled={scanningPlayer || !manualPass.trim()}
            onClick={() => {
              void handleQrPayload(manualPass.trim());
              setManualPass("");
            }}
            className="rounded-lg bg-fest-deep px-3 py-1.5 font-mono text-xs font-bold text-white disabled:opacity-50"
          >
            Add Player
          </button>
        </div>
      </div>

      {/* Set Selector */}
      <div className={`grid gap-2 ${volleyball.maxSets === 5 ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-3"}`}>
        {volleyball.sets.map((s, idx) => (
          <button
            key={s.setNo}
            type="button"
            onClick={() => setActiveSetIdx(idx)}
            className={`rounded-xl border p-3 text-left transition ${
              activeSetIdx === idx
                ? "border-fest-orange bg-fest-orange/10"
                : "border-fest-border bg-white"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase text-fest-deep">
                Set {s.setNo} ({s.team1Points}-{s.team2Points})
              </span>
              {s.winner !== "pending" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
            </div>
            <p className="mt-1 text-xs text-fest-label">
              {s.winner === "team1"
                ? `Won by ${match.team1Name}`
                : s.winner === "team2"
                ? `Won by ${match.team2Name}`
                : s.status === "live"
                ? "Live"
                : "Pending"}
            </p>
          </button>
        ))}
      </div>

      {/* Playing 6 Selection */}
      <div className="space-y-2">
        {activeSetIdx > 0 && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={copySet1Lineup}
              className="rounded-lg border border-fest-border bg-white px-3 py-1 font-mono text-xs font-bold text-fest-deep hover:bg-fest-cream"
            >
              Copy Set 1 Playing 6
            </button>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {(["team1", "team2"] as const).map((side) => {
            const teamName = side === "team1" ? match.team1Name : match.team2Name;
            const verified =
              side === "team1" ? volleyball.team1VerifiedPlayers : volleyball.team2VerifiedPlayers;
            const selected = side === "team1" ? activeSet.team1Playing : activeSet.team2Playing;
            return (
              <div key={side} className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-fest-deep">
                    {teamName} · Playing 6 (Set {activeSet.setNo})
                  </span>
                  <span className="font-mono text-[11px] text-fest-label">
                    {selected.length}/6 selected
                  </span>
                </div>
                {verified.length === 0 ? (
                  <p className="text-xs text-fest-label">No verified players scanned yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {verified.map((p) => {
                      const isPicked = selected.some((s) => s.name === p.name);
                      return (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() => togglePlayerInSet(side, p)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                            isPicked
                              ? "bg-fest-orange text-white"
                              : "border border-fest-border bg-fest-cream/40 text-fest-deep"
                          }`}
                        >
                          <UserCheck className="h-3 w-3" />
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Set Scorer */}
      <div className="rounded-2xl border border-fest-border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-base uppercase text-fest-deep">
            Set {activeSet.setNo} — 15 Points (Win by 2)
          </span>
          <span className="font-mono text-xs text-fest-label">
            {saving ? "Syncing..." : "Auto-synced live"}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {(["team1", "team2"] as const).map((side) => {
            const name = side === "team1" ? match.team1Name : match.team2Name;
            const pts = side === "team1" ? activeSet.team1Points : activeSet.team2Points;
            const isServing = activeSet.servingSide === side;
            const toKey = side === "team1" ? "team1TimeoutUsed" : "team2TimeoutUsed";
            const timeoutUsed = Boolean(activeSet[toKey]);
            return (
              <div
                key={side}
                className={`rounded-xl border p-4 ${
                  isServing ? "border-fest-orange bg-fest-orange/5" : "border-fest-border bg-fest-cream/20"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-bold text-fest-deep">{name}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = updateVolleyball((prev) => ({
                          ...prev,
                          sets: prev.sets.map((s, idx) =>
                            idx !== activeSetIdx ? s : { ...s, [toKey]: !timeoutUsed }
                          ),
                        }));
                        void saveVolleyballState({ ...match, volleyball: next });
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        timeoutUsed
                          ? "bg-amber-500 text-white"
                          : "border border-fest-border text-fest-label"
                      }`}
                    >
                      <Timer className="h-2.5 w-2.5" />
                      {timeoutUsed ? "TO Used" : "1 Timeout"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = updateVolleyball((prev) => ({
                          ...prev,
                          sets: prev.sets.map((s, idx) =>
                            idx !== activeSetIdx ? s : { ...s, servingSide: side }
                          ),
                        }));
                        void saveVolleyballState({ ...match, volleyball: next });
                      }}
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        isServing
                          ? "bg-fest-orange text-white"
                          : "border border-fest-border text-fest-label"
                      }`}
                    >
                      {isServing ? "● Serving" : "Set Serve"}
                    </button>
                  </div>
                </div>
                <div className="my-3 text-center font-display text-5xl font-bold text-fest-deep">
                  {pts}
                </div>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => adjustPoints(side, -1)}
                    className="inline-flex h-11 w-14 items-center justify-center rounded-xl border border-fest-border bg-white text-fest-deep hover:bg-fest-cream"
                  >
                    <Minus className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustPoints(side, 1)}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-fest-orange font-mono text-sm font-bold text-white hover:opacity-95"
                  >
                    <Plus className="h-5 w-5" /> +1 Point
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-fest-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-fest-label">Set Winner:</span>
            <button
              type="button"
              onClick={() => setWinnerManual("team1")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                activeSet.winner === "team1"
                  ? "bg-emerald-600 text-white"
                  : "border border-fest-border text-fest-deep"
              }`}
            >
              {match.team1Name}
            </button>
            <button
              type="button"
              onClick={() => setWinnerManual("team2")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                activeSet.winner === "team2"
                  ? "bg-emerald-600 text-white"
                  : "border border-fest-border text-fest-deep"
              }`}
            >
              {match.team2Name}
            </button>
            <button
              type="button"
              onClick={() => setWinnerManual("pending")}
              className="inline-flex items-center gap-1 rounded-lg border border-fest-border px-2.5 py-1 text-xs text-fest-label"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              const next = updateVolleyball((p) => ({ ...p, matchState: "completed" }));
              await saveVolleyballState({ ...match, volleyball: next });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-mono text-xs font-bold text-white"
          >
            <Trophy className="h-3.5 w-3.5" />
            Complete Match
          </button>
        </div>
      </div>
    </div>
  );
}
