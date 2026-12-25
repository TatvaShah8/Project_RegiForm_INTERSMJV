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
  buildDefaultTableTennisSets,
  computeRacketTotals,
  computeTableTennisAutoServe,
  computeTableTennisTotals,
  type MatchCenterRecord,
  type MatchPlayerEntry,
  type RacketMatchState,
  type RacketScoreData,
  type RacketSetEntry,
} from "@/lib/match-scoring";

interface RacketScorerSectionProps {
  sportKey: "TABLE TENNIS" | "BADMINTON";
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

function resolveSetWinner(
  p1: number,
  p2: number,
  format: "Singles" | "Doubles",
  isTableTennis: boolean
): "pending" | "team1" | "team2" {
  const target = isTableTennis ? (format === "Doubles" ? 21 : 11) : 15;
  if (p1 >= target && p1 - p2 >= 2) return "team1";
  if (p2 >= target && p2 - p1 >= 2) return "team2";
  return "pending";
}

export function RacketScorerSection({
  sportKey,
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
}: RacketScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [activeSetIdx, setActiveSetIdx] = React.useState<0 | 1 | 2>(0);
  const [activeGameIdx, setActiveGameIdx] = React.useState<0 | 1 | 2>(0);
  const [activeSubSetIdx, setActiveSubSetIdx] = React.useState<0 | 1 | 2>(0);

  const isTableTennis = sportKey === "TABLE TENNIS";
  const fieldName = isTableTennis ? "tableTennis" : "badminton";
  const sportLabel = isTableTennis ? "Table Tennis" : "Badminton";

  const rawRacket = match[fieldName];
  const racket: RacketScoreData = {
    matchState: rawRacket?.matchState ?? "upcoming",
    tossWinner: rawRacket?.tossWinner,
    tossDecision: rawRacket?.tossDecision,
    team1VerifiedPlayers: rawRacket?.team1VerifiedPlayers ?? [],
    team2VerifiedPlayers: rawRacket?.team2VerifiedPlayers ?? [],
    sets: isTableTennis
      ? (rawRacket?.sets && rawRacket.sets.length === 9
          ? rawRacket.sets
          : buildDefaultTableTennisSets())
      : (rawRacket?.sets && rawRacket.sets.length === 3
          ? rawRacket.sets
          : [
              { setNo: 1, format: "Singles", status: "pending", team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending", team1Players: [], team2Players: [] },
              { setNo: 2, format: "Doubles", status: "pending", team1Points: 0, team2Points: 0, servingSide: "team2", winner: "pending", team1Players: [], team2Players: [] },
              { setNo: 3, format: "Singles", status: "pending", team1Points: 0, team2Points: 0, servingSide: "team1", winner: "pending", team1Players: [], team2Players: [] },
            ]),
    summaryNote: rawRacket?.summaryNote ?? "",
  };

  const saveRacketState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      const payload = nextMatch[fieldName];
      if (!payload) return;
      const save = beginScoreSave(nextMatch.matchKey);
      setSaving(true);
      try {
        await save.ready;
        if (!save.latest()) return;
        const token = await getToken();
        const res = await fetch("/api/scorer/racket", {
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
            racket: payload,
          }),
        });
        const data = await res.json();
        if (!save.latest()) return;
        if (!res.ok) throw new Error(data.error || `Failed to save ${sportLabel} score`);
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
    [fieldName, getToken, setMatch, setSaving, sportLabel, toast, unlockedCode]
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
        const currentList = racket[field] ?? [];
        if (currentList.some((p) => p.name === verified.name)) {
          toast({
            title: "Already verified",
            description: `${verified.name} is already scanned.`,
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
        const updatedRacket: RacketScoreData = {
          ...racket,
          [field]: [...currentList, verified],
        };
        await saveRacketState({ ...match, [fieldName]: updatedRacket });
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
    [fieldName, getToken, match, racket, saveRacketState, scanTargetTeam, scanningPlayer, toast]
  );

  React.useEffect(() => {
    registerScanHandler(handleQrPayload);
  }, [handleQrPayload, registerScanHandler]);

  const updateRacket = (updater: (prev: RacketScoreData) => RacketScoreData) => {
    const nextRacket = updater(racket);
    setMatch({ ...match, [fieldName]: nextRacket });
    return nextRacket;
  };

  const effectiveSetIdx = isTableTennis
    ? activeGameIdx * 3 + activeSubSetIdx
    : activeSetIdx;
  const activeSet: RacketSetEntry = racket.sets[effectiveSetIdx] ?? racket.sets[0];
  const maxPlayers = activeSet.format === "Doubles" ? 2 : 1;

  const currentRoundGameIdx = (isTableTennis ? activeGameIdx : activeSetIdx) as 0 | 1 | 2;

  const isPlayerBlockedByMinThreeRule = React.useCallback(
    (side: "team1" | "team2", playerName: string, targetGameIdx: 0 | 1 | 2): string | null => {
      const key = side === "team1" ? "team1Players" : "team2Players";
      if (!isTableTennis) {
        const s1Names = (racket.sets[0]?.[key] ?? []).map((p) => p.name);
        const s3Names = (racket.sets[2]?.[key] ?? []).map((p) => p.name);
        if (targetGameIdx === 0 && s3Names.includes(playerName)) {
          return "Same player cannot play both Singles (Round 1 & Round 3). Each player can play 1 Singles and 1 Doubles.";
        }
        if (targetGameIdx === 2 && s1Names.includes(playerName)) {
          return "Same player cannot play both Singles (Round 1 & Round 3). Each player can play 1 Singles and 1 Doubles.";
        }
        return null;
      }
      const g1Names = (racket.sets[0]?.[key] ?? []).map((p) => p.name);
      const g2Names = (racket.sets[3]?.[key] ?? []).map((p) => p.name);
      const g3Names = (racket.sets[6]?.[key] ?? []).map((p) => p.name);

      if (targetGameIdx === 0) {
        if (g3Names.includes(playerName)) {
          return "Same player cannot play both Singles (Game 1 & Game 3).";
        }
        const simSet = new Set([playerName, ...g2Names, ...g3Names]);
        if (g2Names.length === 2 && g3Names.length === 1 && simSet.size < 3) {
          return "Minimum 3 different players must play across the 3 games.";
        }
      } else if (targetGameIdx === 2) {
        if (g1Names.includes(playerName)) {
          return "Same player cannot play both Singles (Game 1 & Game 3).";
        }
        if (g1Names.length === 1 && g2Names.length === 2) {
          const simSet = new Set([...g1Names, ...g2Names, playerName]);
          if (simSet.size < 3) {
            return "Since Game 1 Singles player is in Doubles, Game 3 Singles must be a 3rd player.";
          }
        }
      } else if (targetGameIdx === 1) {
        const nextDoubles = g2Names.includes(playerName)
          ? g2Names
          : [...g2Names, playerName];
        if (g1Names.length === 1 && g3Names.length === 1 && nextDoubles.length === 2) {
          const simSet = new Set([...g1Names, ...nextDoubles, ...g3Names]);
          if (simSet.size < 3) {
            return "Minimum 3 different players must play across the 3 games.";
          }
        }
      }
      return null;
    },
    [isTableTennis, racket.sets]
  );

  const togglePlayerInSet = (side: "team1" | "team2", player: MatchPlayerEntry) => {
    const key = side === "team1" ? "team1Players" : "team2Players";
    const cur = activeSet[key];
    const exists = cur.some((p) => p.name === player.name);
    let nextPlayers: MatchPlayerEntry[];
    if (exists) {
      nextPlayers = cur.filter((p) => p.name !== player.name);
    } else {
      if (cur.length >= maxPlayers) {
        toast({
          title: `${activeSet.format} limit`,
          description: `Max ${maxPlayers} player${maxPlayers > 1 ? "s" : ""} per side in ${activeSet.format}.`,
          variant: "destructive",
        });
        return;
      }
      const violation = isPlayerBlockedByMinThreeRule(
        side,
        player.name,
        currentRoundGameIdx
      );
      if (violation) {
        toast({
          title: isTableTennis ? "Minimum 3 Players Rule" : "One Singles Per Player",
          description: violation,
          variant: "destructive",
        });
        return;
      }
      nextPlayers = [...cur, player];
    }
    const next = updateRacket((prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) => {
        if (isTableTennis) {
          const gameStart = activeGameIdx * 3;
          return idx >= gameStart && idx < gameStart + 3
            ? { ...s, [key]: nextPlayers }
            : s;
        }
        return idx === activeSetIdx ? { ...s, [key]: nextPlayers } : s;
      }),
    }));
    void saveRacketState({ ...match, [fieldName]: next });
  };

  const adjustPoints = (side: "team1" | "team2", delta: 1 | -1) => {
    const next = updateRacket((prev) => {
      const sets = prev.sets.map((s, idx) => {
        if (idx !== effectiveSetIdx) return s;
        const p1 = Math.max(0, s.team1Points + (side === "team1" ? delta : 0));
        const p2 = Math.max(0, s.team2Points + (side === "team2" ? delta : 0));
        const winner = resolveSetWinner(p1, p2, s.format, isTableTennis);
        const initServe = s.initialServingSide ?? s.servingSide ?? "team1";
        const nextServe = isTableTennis
          ? computeTableTennisAutoServe(initServe, p1, p2, s.format)
          : delta > 0
            ? side
            : s.servingSide;
        return {
          ...s,
          team1Points: p1,
          team2Points: p2,
          initialServingSide: initServe,
          servingSide: nextServe,
          winner,
          status: winner !== "pending" ? ("completed" as const) : ("live" as const),
        };
      });
      let matchCompleted = false;
      if (isTableTennis) {
        const tt = computeTableTennisTotals(sets);
        matchCompleted = tt.team1Games >= 2 || tt.team2Games >= 2;
      } else {
        const totals = computeRacketTotals(sets);
        matchCompleted = totals.team1Sets >= 2 || totals.team2Sets >= 2;
      }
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
    void saveRacketState({ ...match, [fieldName]: next });
  };

  const setWinnerManual = async (winner: "pending" | "team1" | "team2") => {
    const next = updateRacket((prev) => ({
      ...prev,
      sets: prev.sets.map((s, idx) =>
        idx === effectiveSetIdx
          ? { ...s, winner, status: winner !== "pending" ? "completed" : "live" }
          : s
      ),
    }));
    await saveRacketState({ ...match, [fieldName]: next });
  };

  const applyTossResult = async () => {
    if (!racket.tossWinner) {
      toast({
        title: "Select Toss Winner",
        description: "Pick which team won the toss before applying.",
        variant: "destructive",
      });
      return;
    }
    const winnerSide: "team1" | "team2" =
      racket.tossWinner === match.team1Name ? "team1" : "team2";
    const decision = racket.tossDecision ?? "serve";
    const firstServer: "team1" | "team2" =
      decision === "serve"
        ? winnerSide
        : winnerSide === "team1"
          ? "team2"
          : "team1";
    const otherServer: "team1" | "team2" =
      firstServer === "team1" ? "team2" : "team1";

    const next = updateRacket((prev) => ({
      ...prev,
      tossDecision: decision,
      matchState:
        prev.matchState === "upcoming" || prev.matchState === "toss"
          ? "live"
          : prev.matchState,
      sets: prev.sets.map((s, idx) => {
        const subIdx = isTableTennis ? idx % 3 : idx;
        const initServe = subIdx % 2 === 0 ? firstServer : otherServer;
        const servingSide = isTableTennis
          ? computeTableTennisAutoServe(
              initServe,
              s.team1Points,
              s.team2Points,
              s.format
            )
          : initServe;
        return {
          ...s,
          initialServingSide: initServe,
          servingSide,
        };
      }),
    }));
    await saveRacketState({ ...match, [fieldName]: next });
    toast({
      title: "Toss Applied",
      description: `${firstServer === "team1" ? match.team1Name : match.team2Name} serves first.`,
    });
  };

  const totals = computeRacketTotals(racket.sets);
  const ttTotals = isTableTennis ? computeTableTennisTotals(racket.sets) : null;

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fest-border bg-white p-4 shadow-sm">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
            {isTableTennis
              ? `${sportLabel} · 3 Games (S–D–S) × Best of 3 Sets · Singles 11 Pts / Doubles 21 Pts`
              : `${sportLabel} · S–D–S (15 Pts, Min 2-Pt Lead)`}
          </p>
          <p className="text-sm font-bold text-fest-deep">
            {isTableTennis && ttTotals ? (
              <>
                {match.team1Name} ({ttTotals.team1Games} Games) — ({ttTotals.team2Games} Games) {match.team2Name}
                <span className="ml-2 font-mono text-xs font-normal text-fest-label">
                  · Sets: {ttTotals.team1Sets}–{ttTotals.team2Sets} · Pts: {ttTotals.team1Points}–{ttTotals.team2Points}
                </span>
              </>
            ) : (
              <>
                {match.team1Name} ({totals.team1Sets}) — ({totals.team2Sets}) {match.team2Name}
                <span className="ml-2 font-mono text-xs font-normal text-fest-label">
                  · Total Pts: {totals.team1Points}–{totals.team2Points}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["upcoming", "toss", "live", "completed"] as RacketMatchState[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={async () => {
                const next = updateRacket((p) => ({ ...p, matchState: st }));
                await saveRacketState({ ...match, [fieldName]: next });
              }}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase ${
                racket.matchState === st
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
            value={racket.tossWinner || ""}
            onChange={(e) =>
              updateRacket((p) => ({ ...p, tossWinner: e.target.value || undefined }))
            }
            className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
          >
            <option value="">Toss Winner...</option>
            <option value={match.team1Name}>{match.team1Name}</option>
            <option value={match.team2Name}>{match.team2Name}</option>
          </select>
          <select
            value={
              isTableTennis
                ? racket.tossDecision === "side"
                  ? "receive"
                  : racket.tossDecision || "serve"
                : racket.tossDecision === "side"
                  ? "side"
                  : "serve"
            }
            onChange={(e) =>
              updateRacket((p) => ({
                ...p,
                tossDecision: e.target.value as "serve" | "receive" | "side",
              }))
            }
            className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
          >
            <option value="serve">{isTableTennis ? "Serve" : "Elected to Serve"}</option>
            {isTableTennis ? (
              <option value="receive">Court / Receive</option>
            ) : (
              <option value="side">Chose Court Side</option>
            )}
          </select>
          <button
            type="button"
            disabled={saving}
            onClick={() => void applyTossResult()}
            className="rounded-lg bg-[var(--maroon)] px-3 py-1.5 font-mono text-xs font-bold text-white"
          >
            Apply Toss
          </button>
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
              {match.team1Name} ({racket.team1VerifiedPlayers.length}/5)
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
              {match.team2Name} ({racket.team2VerifiedPlayers.length}/5)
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

      {/* Game & Set Selector */}
      {isTableTennis && ttTotals ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {ttTotals.games.map((g, gIdx) => (
              <button
                key={g.gameNo}
                type="button"
                onClick={() => setActiveGameIdx(gIdx as 0 | 1 | 2)}
                className={`rounded-xl border p-3 text-left transition ${
                  activeGameIdx === gIdx
                    ? "border-[var(--maroon)] bg-[var(--maroon)]/10"
                    : "border-fest-border bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase text-fest-deep">
                    Game {g.gameNo} · {g.format}
                  </span>
                  {g.winner !== "pending" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                </div>
                <p className="mt-1 text-xs text-fest-label">
                  Sets: {g.team1SubSets}–{g.team2SubSets} ({g.format === "Doubles" ? "21 pts" : "11 pts"})
                </p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {ttTotals.games[activeGameIdx].sets.map((s, subIdx) => (
              <button
                key={s.setNo}
                type="button"
                onClick={() => setActiveSubSetIdx(subIdx as 0 | 1 | 2)}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  activeSubSetIdx === subIdx
                    ? "border-fest-orange bg-fest-orange/10"
                    : "border-fest-border bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase text-fest-deep">
                    Set {subIdx + 1}
                  </span>
                  {s.winner !== "pending" && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                </div>
                <p className="mt-0.5 text-xs text-fest-label">
                  {s.team1Points}–{s.team2Points}
                </p>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {racket.sets.map((s, idx) => (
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
                  Set {s.setNo} · {s.format}
                </span>
                {s.winner !== "pending" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
              </div>
              <p className="mt-1 text-xs text-fest-label">
                {s.team1Points}-{s.team2Points} ·{" "}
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
      )}

      {/* Player Assignment for Active Set */}
      <div className="grid gap-4 md:grid-cols-2">
        {(["team1", "team2"] as const).map((side) => {
          const teamName = side === "team1" ? match.team1Name : match.team2Name;
          const verified =
            side === "team1" ? racket.team1VerifiedPlayers : racket.team2VerifiedPlayers;
          const selected = side === "team1" ? activeSet.team1Players : activeSet.team2Players;
          return (
            <div key={side} className="rounded-xl border border-fest-border bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-fest-deep">
                  {teamName} · Pick {maxPlayers} ({activeSet.format})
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
                    const blockedReason = !isPicked
                      ? isPlayerBlockedByMinThreeRule(
                          side,
                          p.name,
                          currentRoundGameIdx
                        )
                      : null;
                    return (
                      <button
                        key={p.name}
                        type="button"
                        disabled={Boolean(blockedReason)}
                        title={blockedReason ?? undefined}
                        onClick={() => togglePlayerInSet(side, p)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          isPicked
                            ? "bg-[var(--maroon)] text-white"
                            : blockedReason
                              ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 opacity-60"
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

      {/* Live Set Scorer */}
      <div className="rounded-2xl border border-fest-border bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-base uppercase text-fest-deep">
            {isTableTennis
              ? `Game ${activeGameIdx + 1} (${activeSet.format}) · Set ${activeSubSetIdx + 1} — ${activeSet.format === "Doubles" ? "21" : "11"} Pts (Win by 2 · Serve every ${activeSet.format === "Doubles" ? "5" : "2"} pts)`
              : `Set ${activeSet.setNo} (${activeSet.format}) — 15 Pts (Win by 2)`}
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
                  {isTableTennis ? (
                    isServing && (
                      <span className="rounded-full bg-[var(--maroon)] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                        ● Serving
                      </span>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const next = updateRacket((prev) => ({
                          ...prev,
                          sets: prev.sets.map((s, idx) =>
                            idx !== activeSetIdx ? s : { ...s, servingSide: side }
                          ),
                        }));
                        void saveRacketState({ ...match, [fieldName]: next });
                      }}
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        isServing
                          ? "bg-fest-orange text-white"
                          : "border border-fest-border text-fest-label"
                      }`}
                    >
                      {isServing ? "● Serving" : "Set Serve"}
                    </button>
                  )}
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
              const next = updateRacket((p) => ({ ...p, matchState: "completed" }));
              await saveRacketState({ ...match, [fieldName]: next });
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
