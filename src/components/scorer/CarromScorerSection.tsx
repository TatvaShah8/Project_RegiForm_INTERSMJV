"use client";

import * as React from "react";
import {
  Camera,
  CameraOff,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Timer,
  Trash2,
  Trophy,
  UserCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  computeCarromTotals,
  countPlayerCarromRounds,
  type CarromMatchState,
  type CarromRoundEntry,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

interface CarromScorerSectionProps {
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

export function CarromScorerSection({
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
}: CarromScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [activeRoundIdx, setActiveRoundIdx] = React.useState<0 | 1 | 2>(0);
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  const carrom = match.carrom;

  const anyRunning = Boolean(
    carrom?.rounds.some((r) => r.clockStatus === "running")
  );
  React.useEffect(() => {
    if (!anyRunning) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [anyRunning]);

  const saveCarromState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      if (!nextMatch.carrom) return;
      setSaving(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/scorer/carrom", {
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
            venue: nextMatch.venue ?? "",
            streamUrl: nextMatch.streamUrl ?? "",
            carrom: nextMatch.carrom,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not save Carrom");
        setMatch(data.match);
      } catch (err) {
        toast({
          title: "SYNC FAILED",
          description: err instanceof Error ? err.message : "Failed",
          variant: "destructive",
        });
      } finally {
        setSaving(false);
      }
    },
    [getToken, setMatch, setSaving, toast, unlockedCode]
  );

  const handleScanPlayer = React.useCallback(
    async (rawPass: string) => {
      if (!carrom || scanningPlayer) return;
      const cleaned = rawPass.trim();
      if (!cleaned) return;

      const listKey =
        scanTargetTeam === "team1"
          ? "team1VerifiedPlayers"
          : "team2VerifiedPlayers";
      const existingList = carrom[listKey] ?? [];
      if (existingList.length >= 5) {
        toast({
          title: "FULL SQUAD SCANNED",
          description: "All 5 Carrom squad players are already scanned.",
          variant: "destructive",
        });
        return;
      }

      setScanningPlayer(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/scorer/carrom/scan-player", {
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

        const nextMatch: MatchCenterRecord = {
          ...match,
          carrom: {
            ...carrom,
            [listKey]: [...existingList, player],
          },
        };
        setMatch(nextMatch);
        void saveCarromState(nextMatch);
        toast({
          title: "CARROM PLAYER VERIFIED",
          description: `${player.name} added to ${
            scanTargetTeam === "team1" ? match.team1Name : match.team2Name
          }.`,
        });
      } catch (err) {
        toast({
          title: "VERIFICATION FAILED",
          description: err instanceof Error ? err.message : "Invalid pass",
          variant: "destructive",
        });
      } finally {
        setScanningPlayer(false);
      }
    },
    [
      carrom,
      getToken,
      match,
      saveCarromState,
      scanTargetTeam,
      scanningPlayer,
      setMatch,
      toast,
      unlockedCode,
    ]
  );

  React.useEffect(() => {
    registerScanHandler(handleScanPlayer);
  }, [handleScanPlayer, registerScanHandler]);

  if (!carrom) return null;

  const { team1Rounds, team2Rounds } = computeCarromTotals(carrom.rounds);
  const currentRound = carrom.rounds[activeRoundIdx] ?? carrom.rounds[0];
  const requiredCount = currentRound.format === "Doubles" ? 2 : 1;

  const getRemainingSec = (r: CarromRoundEntry) => {
    if (r.clockStatus === "running" && r.clockStartedAt) {
      const base = r.clockRemainingSec ?? r.clockDurationSec ?? 600;
      const elapsed = Math.max(
        0,
        Math.floor((nowMs - new Date(r.clockStartedAt).getTime()) / 1000)
      );
      return Math.max(0, base - elapsed);
    }
    if (r.clockStatus === "finished") return 0;
    return r.clockRemainingSec ?? r.clockDurationSec ?? 600;
  };

  const toggleRoundPlayer = (
    side: "team1" | "team2",
    player: MatchPlayerEntry
  ) => {
    const key = side === "team1" ? "team1Players" : "team2Players";
    const list = currentRound[key] ?? [];
    const exists = list.some((p) => p.name === player.name);

    if (!exists) {
      if (list.length >= requiredCount) {
        toast({
          title: `MAX ${requiredCount} PLAYER${requiredCount > 1 ? "S" : ""}`,
          description: `Round ${currentRound.roundNo} (${currentRound.format}) allows ${requiredCount} player${requiredCount > 1 ? "s" : ""} per team.`,
          variant: "destructive",
        });
        return;
      }
      const totalPlayed = countPlayerCarromRounds(carrom.rounds, side, player.name);
      if (totalPlayed >= 2) {
        toast({
          title: "MAX 2 ROUNDS PER PLAYER",
          description: `${player.name} is already playing in 2 rounds.`,
          variant: "destructive",
        });
        return;
      }
    }

    const updatedList = exists
      ? list.filter((p) => p.name !== player.name)
      : [...list, player];

    const nextRounds = carrom.rounds.map((r, idx) =>
      idx === activeRoundIdx ? { ...r, [key]: updatedList } : r
    );
    const nextMatch = { ...match, carrom: { ...carrom, rounds: nextRounds } };
    setMatch(nextMatch);
    void saveCarromState(nextMatch);
  };

  const handleClockAction = (action: "start" | "pause" | "reset") => {
    const r = currentRound;
    let updated: CarromRoundEntry = { ...r };
    if (action === "start") {
      updated = {
        ...r,
        status: "live",
        clockStatus: "running",
        clockStartedAt: new Date().toISOString(),
        clockRemainingSec:
          r.clockStatus === "paused"
            ? getRemainingSec(r)
            : r.clockDurationSec || 600,
      };
    } else if (action === "pause") {
      updated = {
        ...r,
        clockStatus: "paused",
        clockRemainingSec: getRemainingSec(r),
      };
    } else {
      updated = {
        ...r,
        clockStatus: "idle",
        clockStartedAt: undefined,
        clockRemainingSec: 600,
      };
    }

    const nextRounds = carrom.rounds.map((x, idx) =>
      idx === activeRoundIdx ? updated : x
    );
    const nextMatch: MatchCenterRecord = {
      ...match,
      carrom: {
        ...carrom,
        matchState: action === "start" ? "live" : carrom.matchState,
        rounds: nextRounds,
      },
    };
    setMatch(nextMatch);
    void saveCarromState(nextMatch);
  };

  const handleRoundWinner = (winner: "team1" | "team2" | "pending") => {
    let nextRounds = carrom.rounds.map((r, idx) =>
      idx === activeRoundIdx
        ? {
            ...r,
            winner,
            status: winner === "pending" ? ("live" as const) : ("completed" as const),
            clockStatus:
              winner === "pending" ? r.clockStatus : ("finished" as const),
          }
        : r
    );

    const { team1Rounds: t1W, team2Rounds: t2W } = computeCarromTotals(nextRounds);
    let nextState: CarromMatchState = carrom.matchState;

    if (t1W >= 2 || t2W >= 2) {
      nextState = "completed";
      nextRounds = nextRounds.map((r) =>
        r.roundNo === 3 && r.winner === "pending"
          ? { ...r, status: "not_needed" as const }
          : r
      );
    } else if (nextRounds.every((r) => r.status === "completed")) {
      nextState = "completed";
    } else {
      nextState = "live";
    }

    const nextMatch: MatchCenterRecord = {
      ...match,
      carrom: {
        ...carrom,
        matchState: nextState,
        rounds: nextRounds,
      },
    };
    setMatch(nextMatch);
    void saveCarromState(nextMatch);
  };

  return (
    <>
      {/* Step 2: Scan Squad Passes */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
              <QrCode className="h-5 w-5 text-fest-orange" />
              2. Scan Carrom Squad (Up to 5 per Team)
            </h2>
            <p className="text-xs text-fest-label">
              Verifies <strong>CARROM</strong> registration. Any player can play at most 2 rounds.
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
              className="inline-flex items-center gap-1 rounded-xl bg-fest-deep px-3 py-1.5 text-xs font-bold text-fest-yellow"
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
            Scanning: {match.team1Name} ({carrom.team1VerifiedPlayers.length}/5)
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
            Scanning: {match.team2Name} ({carrom.team2VerifiedPlayers.length}/5)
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
            if (!manualPass.trim()) return;
            void handleScanPlayer(manualPass);
            setManualPass("");
          }}
          className="mb-4 flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={manualPass}
            onChange={(e) => setManualPass(e.target.value)}
            placeholder="Enter Pass ID or GR Number..."
            className="w-full min-w-0 flex-1 rounded-xl border border-fest-border px-3.5 py-2.5 text-sm outline-none focus:border-fest-orange"
          />
          <button
            type="submit"
            disabled={scanningPlayer}
            className="w-full shrink-0 rounded-xl bg-fest-deep px-4 py-2.5 font-display text-xs uppercase text-fest-yellow sm:w-auto"
          >
            {scanningPlayer ? "Checking..." : "Verify Player"}
          </button>
        </form>

        <div className="grid gap-3 md:grid-cols-2">
          {(
            [
              { key: "team1VerifiedPlayers", title: match.team1Name },
              { key: "team2VerifiedPlayers", title: match.team2Name },
            ] as const
          ).map(({ key, title }) => (
            <div key={key} className="rounded-xl border border-fest-border bg-slate-50 p-3">
              <div className="mb-2 font-display text-xs uppercase text-fest-deep">
                {title} Verified ({carrom[key].length}/5)
              </div>
              {carrom[key].length === 0 ? (
                <p className="text-xs text-fest-label">No players scanned yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {carrom[key].map((p, idx) => (
                    <div
                      key={`${p.name}-${idx}`}
                      className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs"
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold text-fest-deep">
                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                        {p.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextMatch: MatchCenterRecord = {
                            ...match,
                            carrom: {
                              ...carrom,
                              [key]: carrom[key].filter((_, i) => i !== idx),
                            },
                          };
                          setMatch(nextMatch);
                          void saveCarromState(nextMatch);
                        }}
                        className="rounded p-1 text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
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
              Toss Winner (Break Choice)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[match.team1Name, match.team2Name].map((tName) => (
                <button
                  key={tName}
                  type="button"
                  onClick={() => {
                    const nextMatch: MatchCenterRecord = {
                      ...match,
                      carrom: {
                        ...carrom,
                        tossWinner: tName,
                        tossDecision: "Break",
                        matchState:
                          carrom.matchState === "upcoming" ? "toss" : carrom.matchState,
                      },
                    };
                    setMatch(nextMatch);
                    void saveCarromState(nextMatch);
                  }}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold ${
                    carrom.tossWinner === tName
                      ? "border-fest-orange bg-amber-100 text-fest-deep"
                      : "border-fest-border bg-white text-fest-label"
                  }`}
                >
                  {tName}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Match Status
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {(["upcoming", "toss", "live", "completed"] as CarromMatchState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    const nextMatch: MatchCenterRecord = {
                      ...match,
                      carrom: { ...carrom, matchState: st },
                    };
                    setMatch(nextMatch);
                    void saveCarromState(nextMatch);
                  }}
                  className={`min-h-[40px] rounded-xl border px-1 py-2 font-mono text-[10px] font-bold uppercase ${
                    carrom.matchState === st
                      ? "border-fest-orange bg-fest-orange text-white"
                      : "border-fest-border bg-white text-fest-label"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Live Stream URL (Auto-saves)
            </label>
            <input
              type="url"
              value={match.streamUrl ?? ""}
              onChange={(e) =>
                setMatch((prev) => (prev ? { ...prev, streamUrl: e.target.value } : prev))
              }
              onBlur={() => void saveCarromState(match)}
              placeholder="https://www.youtube.com/live/..."
              className="w-full rounded-xl border border-fest-border px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Step 4: 3 Rounds (S-D-S) Scoring + 10:00 Clock */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
              <Trophy className="h-5 w-5 text-fest-orange" />
              4. S–D–S Rounds ({match.team1Name}: {team1Rounds} – {match.team2Name}: {team2Rounds})
            </h2>
            <p className="text-xs text-fest-label">
              10 min per round · Max 2 rounds per player · Best of 3 rounds
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700">
            {saving ? "Syncing..." : "Auto-Sync Live ✓"}
          </span>
        </div>

        {/* Round Tabs */}
        <div className="mb-4 grid grid-cols-3 gap-2">
          {([0, 1, 2] as const).map((idx) => {
            const r = carrom.rounds[idx];
            return (
              <button
                key={r.roundNo}
                type="button"
                onClick={() => setActiveRoundIdx(idx)}
                className={`rounded-xl border px-2.5 py-2.5 text-center transition ${
                  activeRoundIdx === idx
                    ? "border-fest-orange bg-amber-100 text-fest-deep shadow-xs"
                    : "border-fest-border bg-white text-fest-label"
                }`}
              >
                <div className="font-display text-sm uppercase">
                  R{r.roundNo} · {r.format}
                </div>
                <div className="font-mono text-[10px] uppercase">
                  {r.status === "not_needed"
                    ? "Not Needed"
                    : r.winner === "team1"
                      ? `${match.team1Name.split(" ")[0]} Won`
                      : r.winner === "team2"
                        ? `${match.team2Name.split(" ")[0]} Won`
                        : formatClock(getRemainingSec(r))}
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-4 rounded-2xl border border-fest-border bg-white p-4">
          {/* 10:00 Round Clock */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-fest-orange" />
              <span className="font-display text-base uppercase text-fest-deep">
                Round {currentRound.roundNo} ({currentRound.format}) Clock
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl bg-slate-900 px-3.5 py-1.5 font-mono text-lg font-bold text-amber-300">
                {formatClock(getRemainingSec(currentRound))}
              </span>
              {currentRound.clockStatus !== "running" ? (
                <button
                  type="button"
                  onClick={() => handleClockAction("start")}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <Play className="h-3.5 w-3.5" /> Start 10:00
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleClockAction("pause")}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white"
                >
                  <Pause className="h-3.5 w-3.5" /> Pause
                </button>
              )}
              <button
                type="button"
                onClick={() => handleClockAction("reset")}
                className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>

          {/* Select Players for Round (Max 1 for Singles, Max 2 for Doubles, Max 2 rounds per player) */}
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                {
                  side: "team1" as const,
                  title: match.team1Name,
                  verified: carrom.team1VerifiedPlayers,
                  selected: currentRound.team1Players,
                },
                {
                  side: "team2" as const,
                  title: match.team2Name,
                  verified: carrom.team2VerifiedPlayers,
                  selected: currentRound.team2Players,
                },
              ]
            ).map(({ side, title, verified, selected }) => (
              <div key={side} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-xs uppercase text-fest-deep">
                    {title} ({currentRound.format})
                  </span>
                  <span className="font-mono text-xs font-bold text-fest-orange">
                    {selected.length}/{requiredCount}
                  </span>
                </div>
                {verified.length === 0 ? (
                  <p className="text-xs text-fest-label">Scan players in Step 2 first.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {verified.map((p, i) => {
                      const active = selected.some((x) => x.name === p.name);
                      const playedCount = countPlayerCarromRounds(
                        carrom.rounds,
                        side,
                        p.name
                      );
                      const maxedOut = !active && playedCount >= 2;
                      return (
                        <button
                          key={`${p.name}-${i}`}
                          type="button"
                          disabled={maxedOut}
                          onClick={() => toggleRoundPlayer(side, p)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : maxedOut
                                ? "border-slate-200 bg-slate-100 text-slate-400 line-through"
                                : "border-fest-border bg-white text-fest-deep"
                          }`}
                        >
                          {p.name} ({playedCount}/2)
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Optional Point Score */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                {match.team1Name} Points (Optional)
              </label>
              <input
                type="number"
                min={0}
                value={currentRound.team1Score ?? ""}
                onChange={(e) => {
                  const val = e.target.value === "" ? undefined : Number(e.target.value);
                  const nextRounds = carrom.rounds.map((r, idx) =>
                    idx === activeRoundIdx ? { ...r, team1Score: val } : r
                  );
                  const nextMatch = { ...match, carrom: { ...carrom, rounds: nextRounds } };
                  setMatch(nextMatch);
                  void saveCarromState(nextMatch);
                }}
                placeholder="0"
                className="w-full rounded-xl border border-fest-border px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                {match.team2Name} Points (Optional)
              </label>
              <input
                type="number"
                min={0}
                value={currentRound.team2Score ?? ""}
                onChange={(e) => {
                  const val = e.target.value === "" ? undefined : Number(e.target.value);
                  const nextRounds = carrom.rounds.map((r, idx) =>
                    idx === activeRoundIdx ? { ...r, team2Score: val } : r
                  );
                  const nextMatch = { ...match, carrom: { ...carrom, rounds: nextRounds } };
                  setMatch(nextMatch);
                  void saveCarromState(nextMatch);
                }}
                placeholder="0"
                className="w-full rounded-xl border border-fest-border px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>

          {/* Round Winner Buttons */}
          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Round {currentRound.roundNo} Winner
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleRoundWinner("team1")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
                  currentRound.winner === "team1"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-fest-border bg-white text-fest-deep"
                }`}
              >
                {match.team1Name} Won R{currentRound.roundNo}
              </button>
              <button
                type="button"
                onClick={() => handleRoundWinner("team2")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
                  currentRound.winner === "team2"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-fest-border bg-white text-fest-deep"
                }`}
              >
                {match.team2Name} Won R{currentRound.roundNo}
              </button>
              <button
                type="button"
                onClick={() => handleRoundWinner("pending")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold ${
                  currentRound.winner === "pending"
                    ? "border-slate-700 bg-slate-700 text-white"
                    : "border-fest-border bg-white text-fest-label"
                }`}
              >
                In Progress
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
