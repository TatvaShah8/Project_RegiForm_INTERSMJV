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
  Trash2,
  Trophy,
  UserCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  computePickleballTotals,
  type MatchCenterRecord,
  type MatchPlayerEntry,
  type PickleballGameScore,
  type PickleballMatchState,
  type PickleballRoundEntry,
  type PickleballScoreData,
} from "@/lib/match-scoring";

interface PickleballScorerSectionProps {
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

function makeGames(count: 1 | 3): PickleballGameScore[] {
  return Array.from({ length: count }, (_, idx) => ({
    gameNo: (idx + 1) as 1 | 2 | 3,
    team1Points: 0,
    team2Points: 0,
    servingSide: "team1",
    winner: "pending",
  }));
}

function resolveGameWinner(
  p1: number,
  p2: number,
  format: "Singles" | "Doubles" = "Singles"
): "pending" | "team1" | "team2" {
  const targetPts = format === "Doubles" ? 21 : 11;
  if (p1 >= targetPts && p1 - p2 >= 2) return "team1";
  if (p2 >= targetPts && p2 - p1 >= 2) return "team2";
  return "pending";
}

function resolveRoundWinner(
  games: PickleballGameScore[],
  gamesPerRound: 1 | 3
): "pending" | "team1" | "team2" {
  const needed = gamesPerRound === 3 ? 2 : 1;
  let w1 = 0;
  let w2 = 0;
  for (const g of games) {
    if (g.winner === "team1") w1 += 1;
    else if (g.winner === "team2") w2 += 1;
  }
  if (w1 >= needed) return "team1";
  if (w2 >= needed) return "team2";
  return "pending";
}

export function PickleballScorerSection({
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
}: PickleballScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [activeRoundIdx, setActiveRoundIdx] = React.useState<0 | 1 | 2>(0);
  const [activeGameIdx, setActiveGameIdx] = React.useState<0 | 1 | 2>(0);

  const pickleball: PickleballScoreData = match.pickleball ?? {
    matchState: "upcoming",
    isFinal: false,
    gamesPerRound: 1,
    team1VerifiedPlayers: [],
    team2VerifiedPlayers: [],
    rounds: [
      { roundNo: 1, format: "Singles", status: "pending", winner: "pending", team1Players: [], team2Players: [], games: makeGames(1) },
      { roundNo: 2, format: "Doubles", status: "pending", winner: "pending", team1Players: [], team2Players: [], games: makeGames(1) },
      { roundNo: 3, format: "Singles", status: "pending", winner: "pending", team1Players: [], team2Players: [], games: makeGames(1) },
    ],
    summaryNote: "",
  };

  const savePickleballState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      if (!nextMatch.pickleball) return;
      const save = beginScoreSave(nextMatch.matchKey);
      setSaving(true);
      try {
        await save.ready;
        if (!save.latest()) return;
        const token = await getToken();
        const res = await fetch("/api/scorer/pickleball", {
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
            pickleball: nextMatch.pickleball,
          }),
        });
        const data = await res.json();
        if (!save.latest()) return;
        if (!res.ok) throw new Error(data.error || "Failed to save Pickleball score");
        if (data.match) setMatch(current => current?.matchKey === nextMatch.matchKey ? data.match : current);
        toast({ title: "Saved", description: "Pickleball score updated." });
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
        if (!res.ok) {
          throw new Error(data.error || "Could not verify player QR");
        }
        const verified: MatchPlayerEntry = data.player;
        const field =
          scanTargetTeam === "team1" ? "team1VerifiedPlayers" : "team2VerifiedPlayers";
        const currentList = pickleball[field] ?? [];
        if (currentList.some((p) => p.name === verified.name)) {
          toast({
            title: "Already verified",
            description: `${verified.name} is already in ${scanTargetTeam === "team1" ? match.team1Name : match.team2Name}.`,
          });
          return;
        }
        if (currentList.length >= 5) {
          toast({
            title: "Squad full",
            description: "Maximum 5 verified players allowed.",
            variant: "destructive",
          });
          return;
        }
        const updatedPb: PickleballScoreData = {
          ...pickleball,
          [field]: [...currentList, verified],
        };
        await savePickleballState({ ...match, pickleball: updatedPb });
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
    [match, pickleball, savePickleballState, scanTargetTeam, scanningPlayer, getToken, toast]
  );

  React.useEffect(() => {
    registerScanHandler(handleQrPayload);
  }, [handleQrPayload, registerScanHandler]);

  const updatePickleball = (updater: (prev: PickleballScoreData) => PickleballScoreData) => {
    const nextPb = updater(pickleball);
    setMatch({ ...match, pickleball: nextPb });
    return nextPb;
  };

  const toggleFormat = async (isFinal: boolean) => {
    const gamesPerRound: 1 | 3 = isFinal ? 3 : 1;
    const next = updatePickleball((prev) => ({
      ...prev,
      isFinal,
      gamesPerRound,
      rounds: prev.rounds.map((r) => ({
        ...r,
        games:
          r.games.length === gamesPerRound
            ? r.games
            : gamesPerRound === 3
            ? [
                r.games[0] ?? makeGames(1)[0],
                { gameNo: 2, team1Points: 0, team2Points: 0, servingSide: "team2", winner: "pending" },
                { gameNo: 3, team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending" },
              ]
            : [r.games[0] ?? makeGames(1)[0]],
      })),
    }));
    await savePickleballState({ ...match, pickleball: next });
  };

  const activeRound: PickleballRoundEntry =
    pickleball.rounds[activeRoundIdx] ?? pickleball.rounds[0];
  const activeGame: PickleballGameScore =
    activeRound.games[activeGameIdx] ?? activeRound.games[0];
  const maxPlayers = activeRound.format === "Doubles" ? 2 : 1;

  const togglePlayerInRound = (side: "team1" | "team2", player: MatchPlayerEntry) => {
    const key = side === "team1" ? "team1Players" : "team2Players";
    const cur = activeRound[key];
    const exists = cur.some((p) => p.name === player.name);
    let nextPlayers: MatchPlayerEntry[];
    if (exists) {
      nextPlayers = cur.filter((p) => p.name !== player.name);
    } else {
      if (cur.length >= maxPlayers) {
        toast({
          title: `${activeRound.format} limit`,
          description: `Max ${maxPlayers} player${maxPlayers > 1 ? "s" : ""} per side in ${activeRound.format}.`,
          variant: "destructive",
        });
        return;
      }
      if (activeRound.format === "Singles") {
        const otherSinglesIdx = activeRoundIdx === 0 ? 2 : 0;
        const otherSinglesPlayers = pickleball.rounds[otherSinglesIdx]?.[key] ?? [];
        if (otherSinglesPlayers.some((p) => p.name === player.name)) {
          toast({
            title: "ONE SINGLES PER PLAYER",
            description: `${player.name} is already playing Singles in Round ${otherSinglesIdx + 1}. Each player can play only 1 Singles and 1 Doubles match.`,
            variant: "destructive",
          });
          return;
        }
      }
      nextPlayers = [...cur, player];
    }
    updatePickleball((prev) => {
      const next: PickleballScoreData = {
        ...prev,
        rounds: prev.rounds.map((r, idx) =>
          idx === activeRoundIdx ? { ...r, [key]: nextPlayers } : r
        ),
      };
      void savePickleballState({ ...match, pickleball: next });
      return next;
    });
  };

  const adjustPoints = (side: "team1" | "team2", delta: 1 | -1) => {
    const next = updatePickleball((prev) => {
      const rounds = prev.rounds.map((r, rIdx) => {
        if (rIdx !== activeRoundIdx) return r;
        const games = r.games.map((g, gIdx) => {
          if (gIdx !== activeGameIdx) return g;
          const p1 = Math.max(0, g.team1Points + (side === "team1" ? delta : 0));
          const p2 = Math.max(0, g.team2Points + (side === "team2" ? delta : 0));
          return {
            ...g,
            team1Points: p1,
            team2Points: p2,
            servingSide: delta > 0 ? side : g.servingSide,
            winner: resolveGameWinner(p1, p2, r.format),
          };
        });
        const rWinner = resolveRoundWinner(games, prev.gamesPerRound);
        return {
          ...r,
          games,
          winner: rWinner,
          status: rWinner !== "pending" ? ("completed" as const) : ("live" as const),
        };
      });
      return {
        ...prev,
        matchState: prev.matchState === "upcoming" || prev.matchState === "toss" ? "live" : prev.matchState,
        rounds,
      };
    });
    void savePickleballState({ ...match, pickleball: next });
  };

  const setGameWinnerManual = async (winner: "pending" | "team1" | "team2") => {
    const next = updatePickleball((prev) => ({
      ...prev,
      rounds: prev.rounds.map((r, rIdx) => {
        if (rIdx !== activeRoundIdx) return r;
        const games = r.games.map((g, gIdx) =>
          gIdx === activeGameIdx ? { ...g, winner } : g
        );
        const rWinner = resolveRoundWinner(games, prev.gamesPerRound);
        return {
          ...r,
          games,
          winner: rWinner,
          status: rWinner !== "pending" ? ("completed" as const) : r.status,
        };
      }),
    }));
    await savePickleballState({ ...match, pickleball: next });
  };

  const totals = computePickleballTotals(pickleball.rounds);

  return (
    <div className="space-y-5">
      {/* Match State & Format Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
            Pickleball S–D–S Match Control
          </p>
          <p className="text-sm font-bold text-fest-deep">
            {match.team1Name} ({totals.team1Rounds}) — ({totals.team2Rounds}) {match.team2Name}
            <span className="ml-2 font-mono text-xs font-normal text-fest-label">
              · {totals.team1Games}–{totals.team2Games} games ({totals.team1Points}–{totals.team2Points} pts)
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => toggleFormat(false)}
            className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
              !pickleball.isFinal
                ? "bg-fest-orange text-white"
                : "border border-fest-border bg-fest-cream/50 text-fest-deep"
            }`}
          >
            League / SF (1 Game · Best of 3)
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => toggleFormat(true)}
            className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
              pickleball.isFinal
                ? "bg-fest-orange text-white"
                : "border border-fest-border bg-fest-cream/50 text-fest-deep"
            }`}
          >
            Final (3 Games each · 9 Sets)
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
            {(["upcoming", "toss", "live", "completed"] as PickleballMatchState[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={async () => {
                  const next = updatePickleball((p) => ({ ...p, matchState: st }));
                  await savePickleballState({ ...match, pickleball: next });
                }}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                  pickleball.matchState === st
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
              value={pickleball.tossWinner || ""}
              onChange={(e) =>
                updatePickleball((p) => ({ ...p, tossWinner: e.target.value || undefined }))
              }
              className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
            >
              <option value="">Toss Winner...</option>
              <option value={match.team1Name}>{match.team1Name}</option>
              <option value={match.team2Name}>{match.team2Name}</option>
            </select>
            <select
              value={pickleball.tossDecision === "side" ? "side" : "serve"}
              onChange={(e) =>
                updatePickleball((p) => ({
                  ...p,
                  tossDecision: e.target.value as "serve" | "side",
                }))
              }
              className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
            >
              <option value="serve">Elected to Serve</option>
              <option value="side">Chose Court Side</option>
            </select>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                const winnerSide: "team1" | "team2" =
                  pickleball.tossWinner === match.team2Name ? "team2" : "team1";
                const otherSide: "team1" | "team2" =
                  winnerSide === "team1" ? "team2" : "team1";
                const decision = pickleball.tossDecision === "side" ? "side" : "serve";
                const initialServe: "team1" | "team2" = pickleball.tossWinner
                  ? decision === "serve"
                    ? winnerSide
                    : otherSide
                  : "team1";
                const next = updatePickleball((prev) => ({
                  ...prev,
                  matchState: prev.matchState === "upcoming" ? "toss" : prev.matchState,
                  tossDecision: decision,
                  rounds: prev.rounds.map((r) => ({
                    ...r,
                    games: r.games.map((g) =>
                      g.team1Points === 0 && g.team2Points === 0 && g.winner === "pending"
                        ? { ...g, servingSide: initialServe }
                        : g
                    ),
                  })),
                }));
                void savePickleballState({ ...match, pickleball: next });
              }}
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
              Verify Squad QR (3 + 2 = 5 Players)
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
              {match.team1Name} ({pickleball.team1VerifiedPlayers.length}/5)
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
              {match.team2Name} ({pickleball.team2VerifiedPlayers.length}/5)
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
              handleQrPayload(manualPass.trim());
              setManualPass("");
            }}
            className="rounded-lg bg-fest-deep px-3 py-1.5 font-mono text-xs font-bold text-white disabled:opacity-50"
          >
            Add Player
          </button>
        </div>
      </div>

      {/* S-D-S Round Selector */}
      <div className="grid grid-cols-3 gap-2">
        {pickleball.rounds.map((r, idx) => (
          <button
            key={r.roundNo}
            type="button"
            onClick={() => {
              setActiveRoundIdx(idx as 0 | 1 | 2);
              setActiveGameIdx(0);
            }}
            className={`rounded-xl border p-3 text-left transition ${
              activeRoundIdx === idx
                ? "border-fest-orange bg-fest-orange/10"
                : "border-fest-border bg-white"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase text-fest-deep">
                Round {r.roundNo} · {r.format}
              </span>
              {r.winner !== "pending" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
            </div>
            <p className="mt-1 text-xs text-fest-label">
              {r.winner === "team1"
                ? `Won by ${match.team1Name}`
                : r.winner === "team2"
                ? `Won by ${match.team2Name}`
                : r.status === "live"
                ? "Live"
                : "Pending"}
            </p>
          </button>
        ))}
      </div>

      {/* Player Assignment for Active Round */}
      <div className="grid gap-4 md:grid-cols-2">
        {(["team1", "team2"] as const).map((side) => {
          const teamName = side === "team1" ? match.team1Name : match.team2Name;
          const verified =
            side === "team1" ? pickleball.team1VerifiedPlayers : pickleball.team2VerifiedPlayers;
          const selected = side === "team1" ? activeRound.team1Players : activeRound.team2Players;
          return (
            <div key={side} className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-fest-deep">
                  {teamName} · Pick {maxPlayers} ({activeRound.format})
                </span>
                <span className="font-mono text-[11px] text-fest-label">
                  {selected.length}/{maxPlayers} selected
                </span>
              </div>
              {verified.length === 0 ? (
                <p className="text-xs text-fest-label">No verified players scanned yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {verified.map((p) => {
                    const isPicked = selected.some((s) => s.name === p.name);
                    const otherSinglesIdx = activeRoundIdx === 0 ? 2 : 0;
                    const key = side === "team1" ? "team1Players" : "team2Players";
                    const blockedByOtherSingles =
                      !isPicked &&
                      activeRound.format === "Singles" &&
                      (pickleball.rounds[otherSinglesIdx]?.[key] ?? []).some(
                        (s) => s.name === p.name
                      );
                    return (
                      <button
                        key={p.name}
                        type="button"
                        disabled={blockedByOtherSingles}
                        title={
                          blockedByOtherSingles
                            ? `Already playing Singles in Round ${otherSinglesIdx + 1}`
                            : undefined
                        }
                        onClick={() => togglePlayerInRound(side, p)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          isPicked
                            ? "bg-fest-orange text-white"
                            : blockedByOtherSingles
                              ? "border border-slate-200 bg-slate-100 text-slate-400 line-through"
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

      {/* Live Game Scorer */}
      <div className="rounded-2xl border border-fest-border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-display text-base uppercase text-fest-deep">
              Round {activeRound.roundNo} ({activeRound.format}) —{" "}
              {activeRound.format === "Doubles" ? "21 Pts" : "11 Pts"} (Win by 2)
            </span>
          </div>
          {activeRound.games.length > 1 && (
            <div className="flex gap-1.5">
              {activeRound.games.map((g, gIdx) => (
                <button
                  key={g.gameNo}
                  type="button"
                  onClick={() => setActiveGameIdx(gIdx as 0 | 1 | 2)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold ${
                    activeGameIdx === gIdx
                      ? "bg-fest-deep text-white"
                      : "border border-fest-border text-fest-deep"
                  }`}
                >
                  Set {g.gameNo} ({g.team1Points}-{g.team2Points})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {(["team1", "team2"] as const).map((side) => {
            const name = side === "team1" ? match.team1Name : match.team2Name;
            const pts = side === "team1" ? activeGame.team1Points : activeGame.team2Points;
            const isServing = activeGame.servingSide === side;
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
                      const next = updatePickleball((prev) => ({
                        ...prev,
                        rounds: prev.rounds.map((r, rIdx) =>
                          rIdx !== activeRoundIdx
                            ? r
                            : {
                                ...r,
                                games: r.games.map((g, gIdx) =>
                                  gIdx !== activeGameIdx ? g : { ...g, servingSide: side }
                                ),
                              }
                        ),
                      }));
                      void savePickleballState({ ...match, pickleball: next });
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
            <span className="font-mono text-xs text-fest-label">Game Winner:</span>
            <button
              type="button"
              onClick={() => setGameWinnerManual("team1")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                activeGame.winner === "team1"
                  ? "bg-emerald-600 text-white"
                  : "border border-fest-border text-fest-deep"
              }`}
            >
              {match.team1Name}
            </button>
            <button
              type="button"
              onClick={() => setGameWinnerManual("team2")}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                activeGame.winner === "team2"
                  ? "bg-emerald-600 text-white"
                  : "border border-fest-border text-fest-deep"
              }`}
            >
              {match.team2Name}
            </button>
            <button
              type="button"
              onClick={() => setGameWinnerManual("pending")}
              className="inline-flex items-center gap-1 rounded-lg border border-fest-border px-2.5 py-1 text-xs text-fest-label"
            >
              <RotateCcw className="h-3 w-3" /> Reset Winner
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => savePickleballState({ ...match, pickleball })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-fest-deep px-4 py-2 font-mono text-xs font-bold text-white"
            >
              <Trophy className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Pickleball Score"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                const next = updatePickleball((p) => ({ ...p, matchState: "completed" }));
                await savePickleballState({ ...match, pickleball: next });
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-mono text-xs font-bold text-white"
            >
              <Trash2 className="hidden h-3.5 w-3.5" />
              Complete Match
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
