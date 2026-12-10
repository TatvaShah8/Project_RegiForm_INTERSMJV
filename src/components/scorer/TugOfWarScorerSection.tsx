"use client";

import * as React from "react";
import {
  Camera,
  CameraOff,
  Copy,
  Play,
  QrCode,
  Trash2,
  Trophy,
  UserCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  computeTugOfWarTotals,
  type MatchCenterRecord,
  type MatchPlayerEntry,
  type TugOfWarMatchState,
  type TugOfWarSide,
} from "@/lib/match-scoring";

interface TugOfWarScorerSectionProps {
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

export function TugOfWarScorerSection({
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
}: TugOfWarScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [activeSetIdx, setActiveSetIdx] = React.useState<0 | 1 | 2>(0);

  const tug = match.tugOfWar;

  const saveTugState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      if (!nextMatch.tugOfWar) return;
      setSaving(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/scorer/tugofwar", {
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
            tugOfWar: nextMatch.tugOfWar,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not save Tug of War");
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
      if (!tug || scanningPlayer) return;
      const cleaned = rawPass.trim();
      if (!cleaned) return;

      const listKey =
        scanTargetTeam === "team1"
          ? "team1VerifiedPlayers"
          : "team2VerifiedPlayers";
      const existingList = tug[listKey] ?? [];

      setScanningPlayer(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/scorer/tugofwar/scan-player", {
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
            description: `${player.name} is already in the verified squad.`,
          });
          return;
        }

        const nextTug = {
          ...tug,
          [listKey]: [...existingList, player],
        };
        const nextMatch = { ...match, tugOfWar: nextTug };
        setMatch(nextMatch);
        void saveTugState(nextMatch);
        toast({
          title: "PLAYER VERIFIED",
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
      getToken,
      match,
      saveTugState,
      scanTargetTeam,
      scanningPlayer,
      setMatch,
      toast,
      tug,
      unlockedCode,
    ]
  );

  React.useEffect(() => {
    registerScanHandler(handleScanPlayer);
  }, [handleScanPlayer, registerScanHandler]);

  if (!tug) return null;

  const { team1Sets, team2Sets } = computeTugOfWarTotals(tug.sets);
  const currentSet = tug.sets[activeSetIdx] ?? tug.sets[0];

  const togglePlayingPlayer = (
    side: "team1" | "team2",
    player: MatchPlayerEntry
  ) => {
    const key = side === "team1" ? "team1Playing" : "team2Playing";
    const currentList = currentSet[key] ?? [];
    const exists = currentList.some((p) => p.name === player.name);

    if (!exists && currentList.length >= 8) {
      toast({
        title: "8 PLAYING PLAYERS MAX",
        description: "Deselect one player first to substitute.",
        variant: "destructive",
      });
      return;
    }

    const updatedList = exists
      ? currentList.filter((p) => p.name !== player.name)
      : [...currentList, player];

    const nextSets = tug.sets.map((s, idx) =>
      idx === activeSetIdx ? { ...s, [key]: updatedList } : s
    );
    const nextMatch = {
      ...match,
      tugOfWar: { ...tug, sets: nextSets },
    };
    setMatch(nextMatch);
    void saveTugState(nextMatch);
  };

  const handleStartSet = (setIdx: 0 | 1 | 2) => {
    const prevSet = setIdx > 0 ? tug.sets[setIdx - 1] : null;
    const target = tug.sets[setIdx];

    // Automatically carry forward previous set's 8 players if current set is empty
    const t1Playing =
      target.team1Playing.length > 0
        ? target.team1Playing
        : prevSet?.team1Playing ?? [];
    const t2Playing =
      target.team2Playing.length > 0
        ? target.team2Playing
        : prevSet?.team2Playing ?? [];

    const nextSets = tug.sets.map((s, idx) =>
      idx === setIdx
        ? {
            ...s,
            status: "live" as const,
            team1Playing: t1Playing,
            team2Playing: t2Playing,
          }
        : s
    );
    const nextMatch: MatchCenterRecord = {
      ...match,
      tugOfWar: {
        ...tug,
        matchState: "live",
        sets: nextSets,
      },
    };
    setMatch(nextMatch);
    void saveTugState(nextMatch);
  };

  const handleSetWinner = (
    setIdx: 0 | 1 | 2,
    winner: "team1" | "team2" | "pending"
  ) => {
    let nextSets = tug.sets.map((s, idx) =>
      idx === setIdx
        ? {
            ...s,
            winner,
            status: winner === "pending" ? ("live" as const) : ("completed" as const),
          }
        : s
    );

    const { team1Sets: t1W, team2Sets: t2W } = computeTugOfWarTotals(nextSets);
    let nextState: TugOfWarMatchState = tug.matchState;

    // If 2–0 reached after Set 2, mark Set 3 as not_needed and complete match
    if (t1W >= 2 || t2W >= 2) {
      nextState = "completed";
      nextSets = nextSets.map((s) =>
        s.setNo === 3 && s.winner === "pending"
          ? { ...s, status: "not_needed" as const }
          : s
      );
    } else if (nextSets.every((s) => s.status === "completed")) {
      nextState = "completed";
    } else {
      nextState = "live";
      // Carry forward playing 8 to next set automatically if empty
      if (setIdx < 2) {
        const cur = nextSets[setIdx];
        const nxt = nextSets[setIdx + 1];
        if (nxt.team1Playing.length === 0 && nxt.team2Playing.length === 0) {
          nextSets = nextSets.map((s, idx) =>
            idx === setIdx + 1
              ? {
                  ...s,
                  team1Playing: cur.team1Playing,
                  team2Playing: cur.team2Playing,
                }
              : s
          );
        }
      }
    }

    const nextMatch: MatchCenterRecord = {
      ...match,
      tugOfWar: {
        ...tug,
        matchState: nextState,
        sets: nextSets,
      },
    };
    setMatch(nextMatch);
    void saveTugState(nextMatch);
  };

  return (
    <>
      {/* Step 2: Scan Full Squad QR Passes */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
              <QrCode className="h-5 w-5 text-fest-orange" />
              2. Scan Team Passes (8 Playing + 2 Subs)
            </h2>
            <p className="text-xs text-fest-label">
              Scan all arriving players to verify <strong>TUG OF WAR</strong> registration.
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
            Scanning: {match.team1Name} ({tug.team1VerifiedPlayers.length})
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
            Scanning: {match.team2Name} ({tug.team2VerifiedPlayers.length})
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
            handleScanPlayer(manualPass);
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
                {title} Verified ({tug[key].length})
              </div>
              {tug[key].length === 0 ? (
                <p className="text-xs text-fest-label">No players scanned yet.</p>
              ) : (
                <div className="max-h-48 space-y-1.5 overflow-y-auto">
                  {tug[key].map((p, idx) => (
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
                            tugOfWar: {
                              ...tug,
                              [key]: tug[key].filter((_, i) => i !== idx),
                            },
                          };
                          setMatch(nextMatch);
                          void saveTugState(nextMatch);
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

      {/* Step 3: Toss Result & Stream */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <h2 className="mb-3 font-display text-lg uppercase text-fest-deep">
          3. Toss Result &amp; Side Choice
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Toss Winner
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[match.team1Name, match.team2Name].map((tName) => (
                <button
                  key={tName}
                  type="button"
                  onClick={() => {
                    const nextMatch: MatchCenterRecord = {
                      ...match,
                      tugOfWar: {
                        ...tug,
                        tossWinner: tName,
                        matchState: tug.matchState === "upcoming" ? "toss" : tug.matchState,
                      },
                    };
                    setMatch(nextMatch);
                    void saveTugState(nextMatch);
                  }}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold ${
                    tug.tossWinner === tName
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
            <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Side Choice
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["left", "right"] as TugOfWarSide[]).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => {
                    const nextMatch: MatchCenterRecord = {
                      ...match,
                      tugOfWar: { ...tug, tossSideChoice: side },
                    };
                    setMatch(nextMatch);
                    void saveTugState(nextMatch);
                  }}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold uppercase ${
                    tug.tossSideChoice === side
                      ? "border-fest-deep bg-fest-deep text-fest-yellow"
                      : "border-fest-border bg-white text-fest-label"
                  }`}
                >
                  {side} Side
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Live Stream URL (Auto-saves)
            </label>
            <input
              type="url"
              value={match.streamUrl ?? ""}
              onChange={(e) =>
                setMatch((prev) => (prev ? { ...prev, streamUrl: e.target.value } : prev))
              }
              onBlur={() => void saveTugState(match)}
              placeholder="https://www.youtube.com/live/..."
              className="w-full rounded-xl border border-fest-border px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Match Status
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {(["upcoming", "toss", "live", "completed"] as TugOfWarMatchState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    const nextMatch: MatchCenterRecord = {
                      ...match,
                      tugOfWar: { ...tug, matchState: st },
                    };
                    setMatch(nextMatch);
                    void saveTugState(nextMatch);
                  }}
                  className={`min-h-[40px] rounded-xl border px-1.5 py-2 font-mono text-[10px] font-bold uppercase ${
                    tug.matchState === st
                      ? "border-fest-orange bg-fest-orange text-white"
                      : "border-fest-border bg-white text-fest-label"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Step 4: Set-by-Set Lineup & Scoring */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
              <Trophy className="h-5 w-5 text-fest-orange" />
              4. Set-by-Set Scoring ({match.team1Name}: {team1Sets} – {match.team2Name}: {team2Sets})
            </h2>
            <p className="text-xs text-fest-label">
              Select 8 playing players, start set, and tap the set winner. Next set keeps the same 8 unless changed.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700">
            {saving ? "Syncing..." : "Auto-Sync Live ✓"}
          </span>
        </div>

        {/* Set Selector Tabs */}
        <div className="mb-4 grid grid-cols-3 gap-2">
          {([0, 1, 2] as const).map((idx) => {
            const s = tug.sets[idx];
            return (
              <button
                key={s.setNo}
                type="button"
                onClick={() => setActiveSetIdx(idx)}
                className={`rounded-xl border px-3 py-2.5 text-center transition ${
                  activeSetIdx === idx
                    ? "border-fest-orange bg-amber-100 text-fest-deep shadow-xs"
                    : "border-fest-border bg-white text-fest-label"
                }`}
              >
                <div className="font-display text-sm uppercase">Set {s.setNo}</div>
                <div className="font-mono text-[10px] uppercase">
                  {s.status === "not_needed"
                    ? "Not Needed"
                    : s.winner === "team1"
                      ? `${match.team1Name.split(" ")[0]} Won`
                      : s.winner === "team2"
                        ? `${match.team2Name.split(" ")[0]} Won`
                        : s.status}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Set Controls */}
        <div className="space-y-4 rounded-2xl border border-fest-border bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-base uppercase text-fest-deep">
              Set {currentSet.setNo} Controls
            </span>
            <div className="flex flex-wrap gap-2">
              {activeSetIdx > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const prev = tug.sets[activeSetIdx - 1];
                    const nextSets = tug.sets.map((s, idx) =>
                      idx === activeSetIdx
                        ? {
                            ...s,
                            team1Playing: prev.team1Playing,
                            team2Playing: prev.team2Playing,
                          }
                        : s
                    );
                    const nextMatch = { ...match, tugOfWar: { ...tug, sets: nextSets } };
                    setMatch(nextMatch);
                    void saveTugState(nextMatch);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-slate-50 px-3 py-2 text-xs font-semibold text-fest-deep"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Set {activeSetIdx} Lineup
                </button>
              )}
              <button
                type="button"
                onClick={() => handleStartSet(activeSetIdx)}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white"
              >
                <Play className="h-3.5 w-3.5" /> Start Set {currentSet.setNo}
              </button>
            </div>
          </div>

          {/* Select 8 Playing Players per team */}
          <div className="grid gap-4 md:grid-cols-2">
            {(
              [
                {
                  side: "team1" as const,
                  title: match.team1Name,
                  verified: tug.team1VerifiedPlayers,
                  playing: currentSet.team1Playing,
                },
                {
                  side: "team2" as const,
                  title: match.team2Name,
                  verified: tug.team2VerifiedPlayers,
                  playing: currentSet.team2Playing,
                },
              ]
            ).map(({ side, title, verified, playing }) => (
              <div key={side} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-xs uppercase text-fest-deep">
                    {title} Playing 8
                  </span>
                  <span className="font-mono text-xs font-bold text-fest-orange">
                    {playing.length}/8 selected
                  </span>
                </div>
                {verified.length === 0 ? (
                  <p className="text-xs text-fest-label">Scan players in Step 2 first.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {verified.map((p, i) => {
                      const active = playing.some((x) => x.name === p.name);
                      return (
                        <button
                          key={`${p.name}-${i}`}
                          type="button"
                          onClick={() => togglePlayingPlayer(side, p)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-fest-border bg-white text-fest-deep"
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Set Winner Buttons */}
          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Set {currentSet.setNo} Result
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleSetWinner(activeSetIdx, "team1")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  currentSet.winner === "team1"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-fest-border bg-white text-fest-deep"
                }`}
              >
                {match.team1Name} Won Set {currentSet.setNo}
              </button>
              <button
                type="button"
                onClick={() => handleSetWinner(activeSetIdx, "team2")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  currentSet.winner === "team2"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-fest-border bg-white text-fest-deep"
                }`}
              >
                {match.team2Name} Won Set {currentSet.setNo}
              </button>
              <button
                type="button"
                onClick={() => handleSetWinner(activeSetIdx, "pending")}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  currentSet.winner === "pending"
                    ? "border-slate-700 bg-slate-700 text-white"
                    : "border-fest-border bg-white text-fest-label"
                }`}
              >
                Reset / In Progress
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
