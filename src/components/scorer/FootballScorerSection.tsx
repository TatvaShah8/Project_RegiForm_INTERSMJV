"use client";

import { beginScoreSave } from "@/lib/score-save";
import * as React from "react";
import {
  Camera,
  CameraOff,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Timer,
  Trophy,
  UserCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type {
  FootballEvent,
  FootballMatchState,
  FootballPenaltyKick,
  FootballScoreData,
  MatchCenterRecord,
  MatchPlayerEntry,
} from "@/lib/match-scoring";

interface FootballScorerSectionProps {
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

export function FootballScorerSection({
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
}: FootballScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [selectedTeam1Player, setSelectedTeam1Player] = React.useState("");
  const [selectedTeam2Player, setSelectedTeam2Player] = React.useState("");
  const [subOutTeam1, setSubOutTeam1] = React.useState("");
  const [subInTeam1, setSubInTeam1] = React.useState("");
  const [subOutTeam2, setSubOutTeam2] = React.useState("");
  const [subInTeam2, setSubInTeam2] = React.useState("");
  const [penaltyShooter, setPenaltyShooter] = React.useState("");
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  const fb = match.football!;

  React.useEffect(() => {
    if (fb.clockStatus !== "running") return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [fb.clockStatus]);

  const remainingSec = React.useMemo(() => {
    if (fb.clockStatus === "running" && fb.clockStartedAt) {
      const base = fb.clockRemainingSec ?? fb.halfDurationSec ?? 1200;
      const elapsed = Math.max(
        0,
        Math.floor((nowMs - new Date(fb.clockStartedAt).getTime()) / 1000)
      );
      return Math.max(0, base - elapsed);
    }
    if (fb.clockStatus === "finished") return 0;
    return fb.clockRemainingSec ?? fb.halfDurationSec ?? 1200;
  }, [fb.clockRemainingSec, fb.clockStartedAt, fb.clockStatus, fb.halfDurationSec, nowMs]);

  const elapsedHalfMin = Math.min(
    20,
    Math.max(1, Math.ceil((1200 - remainingSec) / 60) || 1)
  );

  const saveFootballState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      const save = beginScoreSave(nextMatch.matchKey);
      setSaving(true);
      try {
        await save.ready;
        if (!save.latest()) return;
        const token = await getToken();
        const res = await fetch("/api/scorer/football", {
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
            football: nextMatch.football,
          }),
        });
        const data = await res.json();
        if (!save.latest()) return;
        if (!res.ok) throw new Error(data.error || "Failed to save Football score");
        if (data.match) setMatch(current => current?.matchKey === nextMatch.matchKey ? data.match : current);
      } catch (err) {
        toast({
          title: "SYNC FAILED",
          description: err instanceof Error ? err.message : "Could not save",
          variant: "destructive",
        });
      } finally {
        if (save.latest()) setSaving(false);
        save.finish();
      }
    },
    [getToken, setMatch, setSaving, toast, unlockedCode]
  );

  const commitFootball = React.useCallback(
    (nextFb: FootballScoreData) => {
      const nextMatch: MatchCenterRecord = { ...match, football: nextFb };
      setMatch(nextMatch);
      void saveFootballState(nextMatch);
    },
    [match, saveFootballState, setMatch]
  );

  const handleScanPlayer = React.useCallback(
    async (rawPass: string) => {
      if (scanningPlayer) return;
      const cleaned = rawPass.trim();
      if (!cleaned) return;

      const listKey =
        scanTargetTeam === "team1"
          ? "team1VerifiedPlayers"
          : "team2VerifiedPlayers";
      const existingList = fb[listKey] ?? [];
      if (existingList.length >= 13) {
        toast({
          title: "13 PLAYERS MAX",
          description: "Boys Football squad allows max 13 players (8 playing + 5 extras).",
          variant: "destructive",
        });
        return;
      }

      setScanningPlayer(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/scorer/football/scan-player", {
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
            passId: cleaned,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Pass verification failed");
        }

        const player: MatchPlayerEntry = data.player;
        if (existingList.some((p) => p.name === player.name)) {
          toast({
            title: "ALREADY SCANNED",
            description: `${player.name} is already verified.`,
          });
          return;
        }

        commitFootball({
          ...fb,
          [listKey]: [...existingList, player],
        });
        toast({
          title: "FOOTBALL PLAYER VERIFIED",
          description: `${player.name} added to ${
            scanTargetTeam === "team1" ? match.team1Name : match.team2Name
          }.`,
        });
      } catch (err) {
        toast({
          title: "SCAN REJECTED",
          description: err instanceof Error ? err.message : "Invalid pass",
          variant: "destructive",
        });
      } finally {
        setScanningPlayer(false);
        setManualPass("");
      }
    },
    [
      commitFootball,
      fb,
      getToken,
      match.division,
      match.matchSlug,
      match.sport,
      match.team1Name,
      match.team2Name,
      scanTargetTeam,
      scanningPlayer,
      toast,
      unlockedCode,
    ]
  );

  React.useEffect(() => {
    registerScanHandler(handleScanPlayer);
  }, [handleScanPlayer, registerScanHandler]);

  const togglePlaying8 = (side: "team1" | "team2", player: MatchPlayerEntry) => {
    const key = side === "team1" ? "team1Playing" : "team2Playing";
    const list = fb[key] ?? [];
    const exists = list.some((p) => p.name === player.name);
    if (!exists && list.length >= 8) {
      toast({
        title: "8 PLAYING PLAYERS MAX",
        description: "Boys Football plays 8 per side (+ 5 extras).",
        variant: "destructive",
      });
      return;
    }
    const next = exists
      ? list.filter((p) => p.name !== player.name)
      : [...list, player];
    commitFootball({ ...fb, [key]: next });
  };

  const handleClockToggle = () => {
    if (fb.clockStatus === "running") {
      commitFootball({
        ...fb,
        clockStatus: "paused",
        clockRemainingSec: remainingSec,
        clockStartedAt: undefined,
      });
    } else {
      const nextState: FootballMatchState =
        fb.currentHalf === 2 ? "half2" : "half1";
      commitFootball({
        ...fb,
        matchState: nextState,
        clockStatus: "running",
        clockStartedAt: new Date().toISOString(),
        clockRemainingSec:
          fb.clockStatus === "idle" || fb.clockStatus === "finished"
            ? 1200
            : remainingSec,
      });
    }
  };

  const handleEndHalf = () => {
    if (fb.currentHalf === 1) {
      commitFootball({
        ...fb,
        matchState: "halftime",
        currentHalf: 2,
        clockStatus: "idle",
        clockRemainingSec: 1200,
        clockStartedAt: undefined,
      });
    } else {
      const tied = fb.team1Score === fb.team2Score;
      commitFootball({
        ...fb,
        matchState: tied ? "penalties" : "completed",
        penaltiesActive: tied ? true : fb.penaltiesActive,
        clockStatus: "finished",
        clockRemainingSec: 0,
        clockStartedAt: undefined,
        winner: tied
          ? undefined
          : fb.team1Score > fb.team2Score
            ? "team1"
            : "team2",
      });
    }
  };

  const addEvent = (
    team: "team1" | "team2",
    type: "goal" | "yellow" | "red"
  ) => {
    const playerName =
      team === "team1"
        ? selectedTeam1Player || undefined
        : selectedTeam2Player || undefined;
    if (type === "goal" && !playerName) {
      toast({
        title: "SELECT GOAL SCORER",
        description: `Please select the ${
          team === "team1" ? match.team1Name : match.team2Name
        } player who scored the goal.`,
        variant: "destructive",
      });
      return;
    }
    const ev: FootballEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      half: fb.currentHalf,
      minute: elapsedHalfMin,
      team,
      type,
      playerName,
    };

    let t1H1 = fb.team1Half1;
    let t1H2 = fb.team1Half2;
    let t2H1 = fb.team2Half1;
    let t2H2 = fb.team2Half2;
    if (type === "goal") {
      if (team === "team1") {
        if (fb.currentHalf === 1) t1H1 += 1;
        else t1H2 += 1;
      } else {
        if (fb.currentHalf === 1) t2H1 += 1;
        else t2H2 += 1;
      }
    }

    commitFootball({
      ...fb,
      matchState:
        fb.matchState === "upcoming" || fb.matchState === "toss"
          ? fb.currentHalf === 2
            ? "half2"
            : "half1"
          : fb.matchState,
      team1Half1: t1H1,
      team1Half2: t1H2,
      team2Half1: t2H1,
      team2Half2: t2H2,
      team1Score: t1H1 + t1H2,
      team2Score: t2H1 + t2H2,
      events: [ev, ...fb.events],
    });
  };

  const handleSubstitute = (team: "team1" | "team2") => {
    const outName = team === "team1" ? subOutTeam1 : subOutTeam2;
    const inName = team === "team1" ? subInTeam1 : subInTeam2;
    if (!outName || !inName) {
      toast({
        title: "SELECT BOTH PLAYERS",
        description: "Pick both Player Out (Playing) and Player In (Bench).",
        variant: "destructive",
      });
      return;
    }
    const playingKey = team === "team1" ? "team1Playing" : "team2Playing";
    const verifiedKey = team === "team1" ? "team1VerifiedPlayers" : "team2VerifiedPlayers";
    const currentPlaying = fb[playingKey] ?? [];
    const verified = fb[verifiedKey] ?? [];
    const inPlayer = verified.find((p) => p.name === inName);
    if (!inPlayer) return;

    const nextPlaying = currentPlaying.map((p) =>
      p.name === outName ? inPlayer : p
    );
    const ev: FootballEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      half: fb.currentHalf,
      minute: elapsedHalfMin,
      team,
      type: "sub",
      playerName: inPlayer.name,
      playerOutName: outName,
    };
    commitFootball({
      ...fb,
      [playingKey]: nextPlaying,
      events: [ev, ...fb.events],
    });
    if (team === "team1") {
      setSubOutTeam1("");
      setSubInTeam1("");
    } else {
      setSubOutTeam2("");
      setSubInTeam2("");
    }
    toast({
      title: "SUBSTITUTION RECORDED",
      description: `${inPlayer.name} IN for ${outName}.`,
    });
  };

  const undoLastEvent = () => {
    if (fb.events.length === 0) return;
    const [last, ...rest] = fb.events;
    let t1H1 = fb.team1Half1;
    let t1H2 = fb.team1Half2;
    let t2H1 = fb.team2Half1;
    let t2H2 = fb.team2Half2;
    let nextTeam1Playing = fb.team1Playing;
    let nextTeam2Playing = fb.team2Playing;
    if (last.type === "goal") {
      if (last.team === "team1") {
        if (last.half === 1) t1H1 = Math.max(0, t1H1 - 1);
        else t1H2 = Math.max(0, t1H2 - 1);
      } else {
        if (last.half === 1) t2H1 = Math.max(0, t2H1 - 1);
        else t2H2 = Math.max(0, t2H2 - 1);
      }
    } else if (last.type === "sub" && last.playerName && last.playerOutName) {
      const verifiedKey =
        last.team === "team1" ? "team1VerifiedPlayers" : "team2VerifiedPlayers";
      const outPlayer = fb[verifiedKey].find(
        (p) => p.name === last.playerOutName
      );
      if (outPlayer) {
        if (last.team === "team1") {
          nextTeam1Playing = fb.team1Playing.map((p) =>
            p.name === last.playerName ? outPlayer : p
          );
        } else {
          nextTeam2Playing = fb.team2Playing.map((p) =>
            p.name === last.playerName ? outPlayer : p
          );
        }
      }
    }
    commitFootball({
      ...fb,
      team1Half1: t1H1,
      team1Half2: t1H2,
      team2Half1: t2H1,
      team2Half2: t2H2,
      team1Score: t1H1 + t1H2,
      team2Score: t2H1 + t2H2,
      team1Playing: nextTeam1Playing,
      team2Playing: nextTeam2Playing,
      events: rest,
    });
  };

  const recordPenaltyKick = (
    team: "team1" | "team2",
    result: "scored" | "missed"
  ) => {
    const teamKicks = fb.penaltyKicks.filter((k) => k.team === team);
    const kick: FootballPenaltyKick = {
      kickNo: teamKicks.length + 1,
      team,
      playerName: penaltyShooter || undefined,
      result,
    };
    const nextKicks = [...fb.penaltyKicks, kick];
    const t1 = nextKicks.filter(
      (k) => k.team === "team1" && k.result === "scored"
    ).length;
    const t2 = nextKicks.filter(
      (k) => k.team === "team2" && k.result === "scored"
    ).length;
    const t1Count = nextKicks.filter((k) => k.team === "team1").length;
    const t2Count = nextKicks.filter((k) => k.team === "team2").length;

    // Auto-check winner: after 5 kicks each (or sudden death when equal kicks >= 5 and diff != 0)
    let winner = fb.winner;
    let matchState = fb.matchState;
    if (t1Count >= 5 && t2Count >= 5 && t1Count === t2Count && t1 !== t2) {
      winner = t1 > t2 ? "team1" : "team2";
      matchState = "completed";
    }

    commitFootball({
      ...fb,
      penaltiesActive: true,
      matchState,
      winner,
      penaltyKicks: nextKicks,
      team1Penalties: t1,
      team2Penalties: t2,
    });
    setPenaltyShooter("");
  };

  return (
    <>
      {/* Step 2: Scan Whole Team Passes (Up to 13 per Team) */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
              <QrCode className="h-5 w-5 text-fest-orange" />
              2. Scan Boys Football Passes (Max 13 per Team)
            </h2>
            <p className="text-xs text-fest-label">
              Verifies <strong>FOOTBALL</strong> registration, then pick Playing 8 below.
            </p>
          </div>
          {cameraOn ? (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              <CameraOff className="h-3.5 w-3.5" /> Stop Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--maroon)] px-3 py-1.5 text-xs font-bold text-white"
            >
              <Camera className="h-3.5 w-3.5" /> Start Camera
            </button>
          )}
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setScanTargetTeam("team1")}
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
              scanTargetTeam === "team1"
                ? "border-fest-orange bg-amber-50 text-fest-deep"
                : "border-fest-border bg-white text-fest-label"
            }`}
          >
            Scanning: {match.team1Name} ({fb.team1VerifiedPlayers.length}/13)
          </button>
          <button
            type="button"
            onClick={() => setScanTargetTeam("team2")}
            className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
              scanTargetTeam === "team2"
                ? "border-fest-orange bg-amber-50 text-fest-deep"
                : "border-fest-border bg-white text-fest-label"
            }`}
          >
            Scanning: {match.team2Name} ({fb.team2VerifiedPlayers.length}/13)
          </button>
        </div>

        {cameraOn && (
          <div className="mb-3 overflow-hidden rounded-xl bg-black">
            <video ref={videoRef} playsInline muted className="max-h-64 w-full object-cover" />
          </div>
        )}
        <canvas ref={canvasRef} className="hidden" />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleScanPlayer(manualPass);
          }}
          className="mb-4 flex gap-2"
        >
          <input
            type="text"
            value={manualPass}
            onChange={(e) => setManualPass(e.target.value)}
            placeholder="Enter Pass ID or GR Number..."
            className="min-w-0 flex-1 rounded-xl border border-fest-border bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={scanningPlayer}
            className="rounded-xl bg-[var(--maroon)] px-4 py-2 font-display text-xs uppercase text-white"
          >
            {scanningPlayer ? "Checking..." : "Verify Player"}
          </button>
        </form>

        {/* Playing 8 Picker */}
        <div className="grid gap-3 md:grid-cols-2">
          {(
            [
              {
                vKey: "team1VerifiedPlayers" as const,
                pKey: "team1Playing" as const,
                side: "team1" as const,
                title: match.team1Name,
              },
              {
                vKey: "team2VerifiedPlayers" as const,
                pKey: "team2Playing" as const,
                side: "team2" as const,
                title: match.team2Name,
              },
            ]
          ).map(({ vKey, pKey, side, title }) => {
            const verified = fb[vKey] ?? [];
            const playing = fb[pKey] ?? [];
            return (
              <div key={side} className="rounded-xl border border-fest-border bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-xs uppercase text-fest-deep">
                    {title} Playing 8
                  </span>
                  <span className="font-mono text-xs font-bold text-fest-orange">
                    {playing.length}/8 selected
                  </span>
                </div>
                {verified.length === 0 ? (
                  <p className="text-xs text-fest-label">Scan players above first.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {verified.map((p, idx) => {
                      const active = playing.some((x) => x.name === p.name);
                      return (
                        <button
                          key={`${p.name}-${idx}`}
                          type="button"
                          onClick={() => togglePlaying8(side, p)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-fest-border bg-white text-fest-deep"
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
      </section>

      {/* Step 3: Toss & Stream */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <h2 className="mb-3 font-display text-lg uppercase text-fest-deep">
          3. Toss &amp; Stream
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Toss Winner &amp; Choice
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={fb.tossWinner ?? ""}
                onChange={(e) =>
                  commitFootball({
                    ...fb,
                    matchState: fb.matchState === "upcoming" ? "toss" : fb.matchState,
                    tossWinner: e.target.value || undefined,
                  })
                }
                className="rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
              >
                <option value="">-- Toss Winner --</option>
                <option value={match.team1Name}>{match.team1Name}</option>
                <option value={match.team2Name}>{match.team2Name}</option>
              </select>
              <select
                value={fb.tossDecision ?? ""}
                onChange={(e) =>
                  commitFootball({
                    ...fb,
                    matchState: fb.matchState === "upcoming" ? "toss" : fb.matchState,
                    tossDecision: (e.target.value as "kickoff" | "side") || undefined,
                  })
                }
                className="rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
              >
                <option value="">-- Choice --</option>
                <option value="kickoff">Kick-Off</option>
                <option value="side">Side</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Step 4: Live Match Clock, Goals, Cards & Penalties */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
            <Trophy className="h-5 w-5 text-fest-orange" />
            4. Live Football Scorer — {fb.team1Score} : {fb.team2Score}
          </h2>
          <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700">
            {saving ? "Syncing..." : "Auto-Sync Live ✓"}
          </span>
        </div>

        {/* 20:00 Half Clock */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
          <div className="flex items-center gap-2.5">
            <Timer className="h-5 w-5 text-fest-orange" />
            <div>
              <div className="font-mono text-[11px] font-bold uppercase text-amber-800">
                Half {fb.currentHalf} Clock (20:00)
              </div>
              <div className="font-mono text-2xl font-black text-fest-deep">
                {formatClock(remainingSec)}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleClockToggle}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--maroon)] px-4 py-2 font-display text-xs uppercase text-white"
            >
              {fb.clockStatus === "running" ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" /> {fb.clockStatus === "paused" ? "Resume" : `Start H${fb.currentHalf}`}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleEndHalf}
              className="min-h-[40px] rounded-xl border border-fest-border bg-white px-3.5 py-2 font-display text-xs uppercase text-fest-deep"
            >
              {fb.currentHalf === 1 ? "End Half 1" : "Full Time"}
            </button>
          </div>
        </div>

        {/* Goals & Cards per Team */}
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          {(
            [
              {
                side: "team1" as const,
                name: match.team1Name,
                score: fb.team1Score,
                players: fb.team1Playing.length > 0 ? fb.team1Playing : fb.team1VerifiedPlayers,
                selected: selectedTeam1Player,
                setSelected: setSelectedTeam1Player,
              },
              {
                side: "team2" as const,
                name: match.team2Name,
                score: fb.team2Score,
                players: fb.team2Playing.length > 0 ? fb.team2Playing : fb.team2VerifiedPlayers,
                selected: selectedTeam2Player,
                setSelected: setSelectedTeam2Player,
              },
            ]
          ).map((t) => (
            <div key={t.side} className="rounded-xl border border-fest-border bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-display text-sm uppercase text-fest-deep">
                  {t.name}
                </span>
                <span className="font-mono text-lg font-black text-fest-orange">
                  {t.score}
                </span>
              </div>
              <select
                value={t.selected}
                onChange={(e) => t.setSelected(e.target.value)}
                className="mb-2 w-full rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
              >
                <option value="">-- Select Player (Required for Goal) --</option>
                {t.players.map((p, idx) => (
                  <option key={`${p.name}-${idx}`} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => addEvent(t.side, "goal")}
                  className="min-h-[42px] rounded-xl bg-emerald-600 px-2 py-2 font-display text-xs uppercase text-white"
                >
                  +1 Goal
                </button>
                <button
                  type="button"
                  onClick={() => addEvent(t.side, "yellow")}
                  className="min-h-[42px] rounded-xl border border-amber-400 bg-amber-100 px-2 py-2 text-xs font-bold text-amber-900"
                >
                  🟨 Yellow
                </button>
                <button
                  type="button"
                  onClick={() => addEvent(t.side, "red")}
                  className="min-h-[42px] rounded-xl border border-rose-400 bg-rose-100 px-2 py-2 text-xs font-bold text-rose-900"
                >
                  🟥 Red
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Substitutions per Team */}
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          {(
            [
              {
                side: "team1" as const,
                name: match.team1Name,
                playing: fb.team1Playing,
                verified: fb.team1VerifiedPlayers,
                subOut: subOutTeam1,
                setSubOut: setSubOutTeam1,
                subIn: subInTeam1,
                setSubIn: setSubInTeam1,
              },
              {
                side: "team2" as const,
                name: match.team2Name,
                playing: fb.team2Playing,
                verified: fb.team2VerifiedPlayers,
                subOut: subOutTeam2,
                setSubOut: setSubOutTeam2,
                subIn: subInTeam2,
                setSubIn: setSubInTeam2,
              },
            ]
          ).map((t) => {
            const bench = t.verified.filter(
              (v) => !t.playing.some((p) => p.name === v.name)
            );
            return (
              <div
                key={`sub-${t.side}`}
                className="rounded-xl border border-fest-border bg-slate-50 p-3"
              >
                <div className="mb-2 font-display text-xs uppercase text-fest-deep">
                  Substitution — {t.name}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    value={t.subOut}
                    onChange={(e) => t.setSubOut(e.target.value)}
                    className="w-full rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="">-- Player Out (Playing) --</option>
                    {t.playing.map((p, idx) => (
                      <option key={`out-${p.name}-${idx}`} value={p.name}>
                        OUT: {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={t.subIn}
                    onChange={(e) => t.setSubIn(e.target.value)}
                    className="w-full rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="">-- Player In (Bench) --</option>
                    {bench.map((p, idx) => (
                      <option key={`in-${p.name}-${idx}`} value={p.name}>
                        IN: {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!t.subOut || !t.subIn}
                  onClick={() => handleSubstitute(t.side)}
                  className="mt-2 w-full min-h-[38px] rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-900 disabled:opacity-40"
                >
                  Make Substitution
                </button>
              </div>
            );
          })}
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={undoLastEvent}
            disabled={fb.events.length === 0}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-bold text-fest-deep disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Undo Last Event
          </button>
          <button
            type="button"
            onClick={() =>
              commitFootball({
                ...fb,
                penaltiesActive: !fb.penaltiesActive,
                matchState: !fb.penaltiesActive ? "penalties" : fb.matchState,
              })
            }
            className="min-h-[38px] rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900"
          >
            {fb.penaltiesActive ? "Hide Penalty Shootout" : "Open Penalty Shootout (5 Kicks)"}
          </button>
          <button
            type="button"
            onClick={() => {
              const winner =
                fb.penaltiesActive && fb.team1Penalties !== fb.team2Penalties
                  ? fb.team1Penalties > fb.team2Penalties
                    ? "team1"
                    : "team2"
                  : fb.team1Score > fb.team2Score
                    ? "team1"
                    : fb.team2Score > fb.team1Score
                      ? "team2"
                      : "draw";
              commitFootball({
                ...fb,
                matchState: "completed",
                clockStatus: "finished",
                clockRemainingSec: 0,
                winner,
              });
            }}
            className="ml-auto min-h-[38px] rounded-xl bg-[var(--maroon)] px-4 py-1.5 font-display text-xs uppercase text-white"
          >
            Complete Match
          </button>
        </div>

        {/* Penalty Shootout (5 Kicks + Sudden Death) */}
        {fb.penaltiesActive && (
          <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-sm uppercase text-fest-deep">
                Penalty Shootout — {fb.team1Penalties} : {fb.team2Penalties}
              </span>
              <input
                type="text"
                value={penaltyShooter}
                onChange={(e) => setPenaltyShooter(e.target.value)}
                placeholder="Optional kicker name..."
                className="rounded-lg border border-fest-border bg-white px-2.5 py-1 text-xs"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["team1", "team2"] as const).map((side) => {
                const name = side === "team1" ? match.team1Name : match.team2Name;
                const kicks = fb.penaltyKicks.filter((k) => k.team === side);
                return (
                  <div key={side} className="rounded-xl border border-fest-border bg-white p-3">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-fest-deep">
                      <span>{name}</span>
                      <span>{kicks.length} kicks</span>
                    </div>
                    <div className="mb-2 flex flex-wrap gap-1">
                      {kicks.map((k) => (
                        <span
                          key={`${side}-${k.kickNo}`}
                          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                            k.result === "scored"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          #{k.kickNo} {k.result === "scored" ? "⚽" : "✕"}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => recordPenaltyKick(side, "scored")}
                        className="min-h-[38px] rounded-lg bg-emerald-600 text-xs font-bold text-white"
                      >
                        ⚽ Scored
                      </button>
                      <button
                        type="button"
                        onClick={() => recordPenaltyKick(side, "missed")}
                        className="min-h-[38px] rounded-lg bg-rose-600 text-xs font-bold text-white"
                      >
                        ✕ Missed
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Post-Match Awards: Best Defender & Best Goalkeeper (shown after match is completed) */}
        {fb.matchState === "completed" && (
          <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50/70 p-3.5">
            <div className="mb-2.5 font-display text-sm uppercase text-emerald-900">
              Match Awards (Best Defender &amp; Best Goalkeeper)
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-emerald-800">
                  Best Defender
                </label>
                <select
                  value={fb.bestDefender ?? ""}
                  onChange={(e) =>
                    commitFootball({
                      ...fb,
                      bestDefender: e.target.value || undefined,
                    })
                  }
                  className="mb-1.5 w-full rounded-xl border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="">-- Select Best Defender --</option>
                  {fb.team1VerifiedPlayers.length > 0 && (
                    <optgroup label={match.team1Name}>
                      {fb.team1VerifiedPlayers.map((p, idx) => (
                        <option key={`bd1-${p.name}-${idx}`} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {fb.team2VerifiedPlayers.length > 0 && (
                    <optgroup label={match.team2Name}>
                      {fb.team2VerifiedPlayers.map((p, idx) => (
                        <option key={`bd2-${p.name}-${idx}`} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <input
                  type="text"
                  value={fb.bestDefender ?? ""}
                  onChange={(e) =>
                    commitFootball({
                      ...fb,
                      bestDefender: e.target.value || undefined,
                    })
                  }
                  placeholder="Or type Best Defender name..."
                  className="w-full rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-emerald-800">
                  Best Goalkeeper
                </label>
                <select
                  value={fb.bestGoalkeeper ?? ""}
                  onChange={(e) =>
                    commitFootball({
                      ...fb,
                      bestGoalkeeper: e.target.value || undefined,
                    })
                  }
                  className="mb-1.5 w-full rounded-xl border border-emerald-200 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="">-- Select Best Goalkeeper --</option>
                  {fb.team1VerifiedPlayers.length > 0 && (
                    <optgroup label={match.team1Name}>
                      {fb.team1VerifiedPlayers.map((p, idx) => (
                        <option key={`gk1-${p.name}-${idx}`} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {fb.team2VerifiedPlayers.length > 0 && (
                    <optgroup label={match.team2Name}>
                      {fb.team2VerifiedPlayers.map((p, idx) => (
                        <option key={`gk2-${p.name}-${idx}`} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <input
                  type="text"
                  value={fb.bestGoalkeeper ?? ""}
                  onChange={(e) =>
                    commitFootball({
                      ...fb,
                      bestGoalkeeper: e.target.value || undefined,
                    })
                  }
                  placeholder="Or type Best Goalkeeper name..."
                  className="w-full rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
