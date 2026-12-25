"use client";

import { beginScoreSave } from "@/lib/score-save";
import * as React from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Minus,
  Pause,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Timer,
  Trophy,
  UserCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  computeKhoKhoTotals,
  type KhoKhoMatchState,
  type KhoKhoScoreData,
  type KhoKhoTurnEntry,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

interface KhoKhoScorerSectionProps {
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

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function KhoKhoScorerSection({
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
}: KhoKhoScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [activeTurnIdx, setActiveTurnIdx] = React.useState<0 | 1>(0);
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  const khoKho: KhoKhoScoreData = match.khoKho ?? {
    matchState: "upcoming",
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    team1Playing: [],
    team2Playing: [],
    turns: [
      { turnNo: 1, chasingTeam: "team1", status: "pending", points: 0, clockStatus: "idle", clockDurationSec: 540, clockRemainingSec: 540 },
      { turnNo: 2, chasingTeam: "team2", status: "pending", points: 0, clockStatus: "idle", clockDurationSec: 540, clockRemainingSec: 540 },
    ],
    summaryNote: "",
  };

  const anyRunning = khoKho.turns.some((t) => t.clockStatus === "running");
  React.useEffect(() => {
    if (!anyRunning) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [anyRunning]);

  const getTurnRemaining = (t: KhoKhoTurnEntry) => {
    if (t.clockStatus === "running" && t.clockStartedAt) {
      const base = t.clockRemainingSec ?? t.clockDurationSec ?? 540;
      const elapsed = Math.max(0, Math.floor((nowMs - new Date(t.clockStartedAt).getTime()) / 1000));
      return Math.max(0, base - elapsed);
    }
    if (t.clockStatus === "finished") return 0;
    return t.clockRemainingSec ?? t.clockDurationSec ?? 540;
  };

  const saveKhoKhoState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      if (!nextMatch.khoKho) return;
      const save = beginScoreSave(nextMatch.matchKey);
      setSaving(true);
      try {
        await save.ready;
        if (!save.latest()) return;
        const token = await getToken();
        const res = await fetch("/api/scorer/khokho", {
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
            khoKho: nextMatch.khoKho,
          }),
        });
        const data = await res.json();
        if (!save.latest()) return;
        if (!res.ok) throw new Error(data.error || "Failed to save Kho-Kho score");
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
        const currentList = khoKho[field] ?? [];
        if (currentList.some((p) => p.name === verified.name)) {
          toast({ title: "Already verified", description: `${verified.name} is already scanned.` });
          return;
        }
        if (currentList.length >= 12) {
          toast({ title: "Squad full", description: "Maximum 12 players allowed.", variant: "destructive" });
          return;
        }
        const updatedKk: KhoKhoScoreData = {
          ...khoKho,
          [field]: [...currentList, verified],
        };
        await saveKhoKhoState({ ...match, khoKho: updatedKk });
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
    [getToken, khoKho, match, saveKhoKhoState, scanTargetTeam, scanningPlayer, toast, unlockedCode]
  );

  React.useEffect(() => {
    registerScanHandler(handleQrPayload);
  }, [handleQrPayload, registerScanHandler]);

  const updateKhoKho = (updater: (prev: KhoKhoScoreData) => KhoKhoScoreData) => {
    const nextKk = updater(khoKho);
    setMatch({ ...match, khoKho: nextKk });
    return nextKk;
  };

  const togglePlaying9 = (side: "team1" | "team2", player: MatchPlayerEntry) => {
    const key = side === "team1" ? "team1Playing" : "team2Playing";
    const cur = khoKho[key];
    const exists = cur.some((p) => p.name === player.name);
    let nextPlayers: MatchPlayerEntry[];
    if (exists) {
      nextPlayers = cur.filter((p) => p.name !== player.name);
    } else {
      if (cur.length >= 9) {
        toast({ title: "Playing 9 limit", description: "Maximum 9 playing players.", variant: "destructive" });
        return;
      }
      nextPlayers = [...cur, player];
    }
    const next = updateKhoKho((prev) => ({ ...prev, [key]: nextPlayers }));
    void saveKhoKhoState({ ...match, khoKho: next });
  };

  const applyTossAndOrder = async (winnerName: string, decision: "chase" | "defend") => {
    const winnerIsTeam1 = winnerName === match.team1Name;
    const firstChaser: "team1" | "team2" =
      decision === "chase"
        ? winnerIsTeam1
          ? "team1"
          : "team2"
        : winnerIsTeam1
        ? "team2"
        : "team1";
    const secondChaser: "team1" | "team2" = firstChaser === "team1" ? "team2" : "team1";

    const next = updateKhoKho((prev) => ({
      ...prev,
      tossWinner: winnerName || undefined,
      tossDecision: decision,
      turns: [
        { ...prev.turns[0], chasingTeam: firstChaser },
        { ...prev.turns[1], chasingTeam: secondChaser },
      ],
    }));
    await saveKhoKhoState({ ...match, khoKho: next });
  };

  const activeTurn = khoKho.turns[activeTurnIdx] ?? khoKho.turns[0];
  const chasingName =
    activeTurn.chasingTeam === "team1" ? match.team1Name : match.team2Name;
  const defendingName =
    activeTurn.chasingTeam === "team1" ? match.team2Name : match.team1Name;

  const controlClock = async (action: "start" | "pause" | "reset") => {
    const rem = getTurnRemaining(activeTurn);
    const next = updateKhoKho((prev) => ({
      ...prev,
      matchState:
        action === "start" && (prev.matchState === "upcoming" || prev.matchState === "toss")
          ? "live"
          : prev.matchState,
      turns: prev.turns.map((t, idx) => {
        if (idx !== activeTurnIdx) return t;
        if (action === "start") {
          return {
            ...t,
            status: "live",
            clockStatus: "running",
            clockStartedAt: new Date().toISOString(),
            clockRemainingSec: rem > 0 ? rem : 540,
          };
        }
        if (action === "pause") {
          return {
            ...t,
            clockStatus: "paused",
            clockRemainingSec: rem,
            clockStartedAt: undefined,
          };
        }
        return {
          ...t,
          clockStatus: "idle",
          clockRemainingSec: 540,
          clockStartedAt: undefined,
        };
      }),
    }));
    await saveKhoKhoState({ ...match, khoKho: next });
  };

  const adjustPoints = (delta: 1 | -1) => {
    const next = updateKhoKho((prev) => ({
      ...prev,
      matchState:
        prev.matchState === "upcoming" || prev.matchState === "toss"
          ? "live"
          : prev.matchState,
      turns: prev.turns.map((t, idx) =>
        idx !== activeTurnIdx
          ? t
          : {
              ...t,
              status: t.status === "pending" ? "live" : t.status,
              points: Math.max(0, t.points + delta),
            }
      ),
    }));
    void saveKhoKhoState({ ...match, khoKho: next });
  };

  const completeTurn = async () => {
    const rem = getTurnRemaining(activeTurn);
    const next = updateKhoKho((prev) => ({
      ...prev,
      turns: prev.turns.map((t, idx) =>
        idx !== activeTurnIdx
          ? t
          : {
              ...t,
              status: "completed",
              clockStatus: "finished",
              clockRemainingSec: rem,
              clockStartedAt: undefined,
            }
      ),
    }));
    await saveKhoKhoState({ ...match, khoKho: next });
  };

  const totals = computeKhoKhoTotals(khoKho.turns);

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
            Girls Kho-Kho · 2 Turns × 9:00 (1 Out = 1 Pt)
          </p>
          <p className="text-sm font-bold text-fest-deep">
            {match.team1Name} ({totals.team1Points}) — ({totals.team2Points}) {match.team2Name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["upcoming", "toss", "live", "completed"] as KhoKhoMatchState[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={async () => {
                const next = updateKhoKho((p) => ({ ...p, matchState: st }));
                await saveKhoKhoState({ ...match, khoKho: next });
              }}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                khoKho.matchState === st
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
          Toss &amp; Turn 1 Choice
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={khoKho.tossWinner || ""}
            onChange={(e) =>
              void applyTossAndOrder(e.target.value, khoKho.tossDecision || "chase")
            }
            className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
          >
            <option value="">Toss Winner...</option>
            <option value={match.team1Name}>{match.team1Name}</option>
            <option value={match.team2Name}>{match.team2Name}</option>
          </select>
          <select
            value={khoKho.tossDecision || "chase"}
            onChange={(e) =>
              void applyTossAndOrder(
                khoKho.tossWinner || match.team1Name,
                e.target.value as "chase" | "defend"
              )
            }
            className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
          >
            <option value="chase">Elected to Chase First</option>
            <option value="defend">Elected to Defend First</option>
          </select>
        </div>
      </div>

      {/* Squad QR Scanner */}
      <div className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-fest-orange" />
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-fest-deep">
              Verify Squad QR (Up to 12 Players · Pick Playing 9)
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
              {match.team1Name} ({khoKho.team1VerifiedPlayers.length}/12)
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
              {match.team2Name} ({khoKho.team2VerifiedPlayers.length}/12)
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

      {/* Playing 9 Selection */}
      <div className="grid gap-4 md:grid-cols-2">
        {(["team1", "team2"] as const).map((side) => {
          const teamName = side === "team1" ? match.team1Name : match.team2Name;
          const verified =
            side === "team1" ? khoKho.team1VerifiedPlayers : khoKho.team2VerifiedPlayers;
          const selected = side === "team1" ? khoKho.team1Playing : khoKho.team2Playing;
          return (
            <div key={side} className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-fest-deep">
                  {teamName} · Playing 9
                </span>
                <span className="font-mono text-[11px] text-fest-label">
                  {selected.length}/9 selected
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
                        onClick={() => togglePlaying9(side, p)}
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

      {/* Turn 1 & Turn 2 Tabs */}
      <div className="grid grid-cols-2 gap-3">
        {khoKho.turns.map((t, idx) => {
          const chaser = t.chasingTeam === "team1" ? match.team1Name : match.team2Name;
          return (
            <button
              key={t.turnNo}
              type="button"
              onClick={() => setActiveTurnIdx(idx as 0 | 1)}
              className={`rounded-xl border p-3 text-left transition ${
                activeTurnIdx === idx
                  ? "border-fest-orange bg-fest-orange/10"
                  : "border-fest-border bg-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase text-fest-deep">
                  Turn {t.turnNo} · {chaser} Chasing
                </span>
                {t.status === "completed" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              </div>
              <p className="mt-1 font-mono text-xs text-fest-label">
                {t.points} Pts · {formatClock(getTurnRemaining(t))}
              </p>
            </button>
          );
        })}
      </div>

      {/* Live Turn Clock & Scorer */}
      <div className="rounded-2xl border border-fest-border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-display text-base uppercase text-fest-deep">
              Turn {activeTurn.turnNo}: {chasingName} (Chasing) vs {defendingName} (Defending)
            </span>
            <p className="font-mono text-xs text-fest-label">
              {saving ? "Syncing..." : "Auto-synced live"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 font-mono text-sm font-bold text-amber-300">
              <Timer className="h-4 w-4" />
              {formatClock(getTurnRemaining(activeTurn))}
            </span>
            {activeTurn.clockStatus === "running" ? (
              <button
                type="button"
                onClick={() => void controlClock("pause")}
                className="inline-flex items-center gap-1 rounded-lg border border-fest-border px-2.5 py-1.5 text-xs font-bold"
              >
                <Pause className="h-3.5 w-3.5" /> Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void controlClock("start")}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white"
              >
                <Play className="h-3.5 w-3.5" /> Start 9:00
              </button>
            )}
            <button
              type="button"
              onClick={() => void controlClock("reset")}
              className="inline-flex items-center gap-1 rounded-lg border border-fest-border px-2.5 py-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="my-4 rounded-xl border border-fest-orange/30 bg-fest-orange/5 p-5 text-center">
          <p className="font-mono text-xs font-bold uppercase text-fest-label">
            {chasingName} Chasing Points (1 Out = 1 Point)
          </p>
          <div className="my-2 font-display text-6xl font-bold text-fest-deep">
            {activeTurn.points}
          </div>
          <div className="mx-auto flex max-w-xs items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => adjustPoints(-1)}
              className="inline-flex h-12 w-16 items-center justify-center rounded-xl border border-fest-border bg-white text-fest-deep hover:bg-fest-cream"
            >
              <Minus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => adjustPoints(1)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-1 rounded-xl bg-fest-orange font-mono text-sm font-bold text-white hover:opacity-95"
            >
              <Plus className="h-5 w-5" /> +1 Runner Out
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-fest-border pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={() => void completeTurn()}
            className="rounded-xl border border-fest-border bg-fest-cream/50 px-3 py-2 font-mono text-xs font-bold text-fest-deep"
          >
            Finish Turn {activeTurn.turnNo}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              const next = updateKhoKho((p) => ({ ...p, matchState: "completed" }));
              await saveKhoKhoState({ ...match, khoKho: next });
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
