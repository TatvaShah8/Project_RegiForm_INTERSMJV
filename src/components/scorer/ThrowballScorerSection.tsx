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
  Trophy,
  UserCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  computeThrowballTotals,
  type MatchCenterRecord,
  type MatchPlayerEntry,
  type ThrowballMatchState,
  type ThrowballScoreData,
  type ThrowballSetEntry,
} from "@/lib/match-scoring";

interface ThrowballScorerSectionProps {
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

function resolveSetWinner(p1: number, p2: number): "pending" | "team1" | "team2" {
  if (p1 >= 15 && p1 - p2 >= 2) return "team1";
  if (p2 >= 15 && p2 - p1 >= 2) return "team2";
  return "pending";
}

export function ThrowballScorerSection({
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
}: ThrowballScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [activeSetIdx, setActiveSetIdx] = React.useState<0 | 1 | 2>(0);

  const throwball: ThrowballScoreData = match.throwball ?? {
    matchState: "upcoming",
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    sets: [
      { setNo: 1, status: "pending", team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending", team1Playing: [], team2Playing: [] },
      { setNo: 2, status: "pending", team1Points: 0, team2Points: 0, servingSide: "team2", winner: "pending", team1Playing: [], team2Playing: [] },
      { setNo: 3, status: "pending", team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending", team1Playing: [], team2Playing: [] },
    ],
    summaryNote: "",
  };

  const saveThrowballState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      if (!nextMatch.throwball) return;
      const save = beginScoreSave(nextMatch.matchKey);
      setSaving(true);
      try {
        await save.ready;
        if (!save.latest()) return;
        const token = await getToken();
        const res = await fetch("/api/scorer/throwball", {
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
            throwball: nextMatch.throwball,
          }),
        });
        const data = await res.json();
        if (!save.latest()) return;
        if (!res.ok) throw new Error(data.error || "Failed to save Throwball score");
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
        const currentList = throwball[field] ?? [];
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
        const updatedTb: ThrowballScoreData = {
          ...throwball,
          [field]: [...currentList, verified],
        };
        await saveThrowballState({ ...match, throwball: updatedTb });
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
    [getToken, match, saveThrowballState, scanTargetTeam, scanningPlayer, throwball, toast]
  );

  React.useEffect(() => {
    registerScanHandler(handleQrPayload);
  }, [handleQrPayload, registerScanHandler]);

  const updateThrowball = (updater: (prev: ThrowballScoreData) => ThrowballScoreData) => {
    const nextTb = updater(throwball);
    setMatch({ ...match, throwball: nextTb });
    return nextTb;
  };

  const activeSet: ThrowballSetEntry = throwball.sets[activeSetIdx] ?? throwball.sets[0];

  const togglePlayerInSet = (side: "team1" | "team2", player: MatchPlayerEntry) => {
    const key = side === "team1" ? "team1Playing" : "team2Playing";
    const cur = activeSet[key];
    const exists = cur.some((p) => p.name === player.name);
    let nextPlayers: MatchPlayerEntry[];
    if (exists) {
      nextPlayers = cur.filter((p) => p.name !== player.name);
    } else {
      if (cur.length >= 7) {
        toast({
          title: "Playing 7 limit",
          description: "Maximum 7 active players on court per team.",
          variant: "destructive",
        });
        return;
      }
      nextPlayers = [...cur, player];
    }
    const next = updateThrowball((prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) =>
        idx === activeSetIdx ? { ...s, [key]: nextPlayers } : s
      ),
    }));
    void saveThrowballState({ ...match, throwball: next });
  };

  const copySet1Lineup = () => {
    if (activeSetIdx === 0) return;
    const set1 = throwball.sets[0];
    const next = updateThrowball((prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) =>
        idx === activeSetIdx
          ? { ...s, team1Playing: set1.team1Playing, team2Playing: set1.team2Playing }
          : s
      ),
    }));
    void saveThrowballState({ ...match, throwball: next });
  };

  const adjustPoints = (side: "team1" | "team2", delta: 1 | -1) => {
    const next = updateThrowball((prev) => {
      const sets = prev.sets.map((s, idx) => {
        if (idx !== activeSetIdx) return s;
        const p1 = Math.max(0, s.team1Points + (side === "team1" ? delta : 0));
        const p2 = Math.max(0, s.team2Points + (side === "team2" ? delta : 0));
        const winner = resolveSetWinner(p1, p2);
        return {
          ...s,
          team1Points: p1,
          team2Points: p2,
          servingSide: delta > 0 ? side : s.servingSide,
          winner,
          status: winner !== "pending" ? ("completed" as const) : ("live" as const),
        };
      });
      const totals = computeThrowballTotals(sets);
      const matchCompleted = totals.team1Sets >= 2 || totals.team2Sets >= 2;
      return {
        ...prev,
        matchState: matchCompleted
          ? "completed"
          : prev.matchState === "upcoming" || prev.matchState === "toss"
          ? "live"
          : prev.matchState,
        sets,
      };
    });
    void saveThrowballState({ ...match, throwball: next });
  };

  const setWinnerManual = async (winner: "pending" | "team1" | "team2") => {
    const next = updateThrowball((prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) =>
        idx === activeSetIdx
          ? { ...s, winner, status: winner !== "pending" ? "completed" : "live" }
          : s
      ),
    }));
    await saveThrowballState({ ...match, throwball: next });
  };

  const totals = computeThrowballTotals(throwball.sets);

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
            Girls Throwball · Best of 3 Sets (15 Pts Rally)
          </p>
          <p className="text-sm font-bold text-fest-deep">
            {match.team1Name} ({totals.team1Sets}) — ({totals.team2Sets}) {match.team2Name}
            <span className="ml-2 font-mono text-xs font-normal text-fest-label">
              · Total Pts: {totals.team1Points}–{totals.team2Points}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["upcoming", "toss", "live", "completed"] as ThrowballMatchState[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={async () => {
                const next = updateThrowball((p) => ({ ...p, matchState: st }));
                await saveThrowballState({ ...match, throwball: next });
              }}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                throwball.matchState === st
                  ? "bg-fest-deep text-white"
                  : "border border-fest-border bg-fest-cream/40 text-fest-deep"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Toss */}
      <div className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <p className="mb-2 font-mono text-xs font-bold uppercase tracking-wider text-fest-label">
          Toss Result
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={throwball.tossWinner || ""}
            onChange={(e) =>
              updateThrowball((p) => ({ ...p, tossWinner: e.target.value || undefined }))
            }
            className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
          >
            <option value="">Toss Winner...</option>
            <option value={match.team1Name}>{match.team1Name}</option>
            <option value={match.team2Name}>{match.team2Name}</option>
          </select>
          <select
            value={throwball.tossDecision || "serve"}
            onChange={(e) =>
              updateThrowball((p) => ({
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
            onClick={() => saveThrowballState({ ...match, throwball })}
            className="rounded-lg bg-fest-orange px-3 py-1.5 font-mono text-xs font-bold text-white"
          >
            Save Toss
          </button>
        </div>
      </div>

      {/* Squad QR Scanner */}
      <div className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-fest-orange" />
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-fest-deep">
              Verify Squad QR (7 Playing + 3 Subs = 10 Players)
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
              {match.team1Name} ({throwball.team1VerifiedPlayers.length}/10)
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
              {match.team2Name} ({throwball.team2VerifiedPlayers.length}/10)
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
      <div className="grid grid-cols-3 gap-2">
        {throwball.sets.map((s, idx) => (
          <button
            key={s.setNo}
            type="button"
            onClick={() => setActiveSetIdx(idx as 0 | 1 | 2)}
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

      {/* Playing 7 Selection */}
      <div className="space-y-2">
        {activeSetIdx > 0 && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={copySet1Lineup}
              className="rounded-lg border border-fest-border bg-white px-3 py-1 font-mono text-xs font-bold text-fest-deep hover:bg-fest-cream"
            >
              Copy Set 1 Playing 7
            </button>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {(["team1", "team2"] as const).map((side) => {
            const teamName = side === "team1" ? match.team1Name : match.team2Name;
            const verified =
              side === "team1" ? throwball.team1VerifiedPlayers : throwball.team2VerifiedPlayers;
            const selected = side === "team1" ? activeSet.team1Playing : activeSet.team2Playing;
            return (
              <div key={side} className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-fest-deep">
                    {teamName} · Playing 7 (Set {activeSet.setNo})
                  </span>
                  <span className="font-mono text-[11px] text-fest-label">
                    {selected.length}/7 selected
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
            return (
              <div
                key={side}
                className={`rounded-xl border p-4 ${
                  isServing ? "border-fest-orange bg-fest-orange/5" : "border-fest-border bg-fest-cream/20"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold text-fest-deep">{name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = updateThrowball((prev) => ({
                        ...prev,
                        sets: prev.sets.map((s, idx) =>
                          idx !== activeSetIdx ? s : { ...s, servingSide: side }
                        ),
                      }));
                      void saveThrowballState({ ...match, throwball: next });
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
              const next = updateThrowball((p) => ({ ...p, matchState: "completed" }));
              await saveThrowballState({ ...match, throwball: next });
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
