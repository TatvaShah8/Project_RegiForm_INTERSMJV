"use client";

import { beginScoreSave } from "@/lib/score-save";
import * as React from "react";
import {
  ArrowLeftRight,
  Camera,
  CameraOff,
  QrCode,
  RotateCcw,
  Trash2,
  Trophy,
  UserCheck,
  Zap,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  formatBallsToOvers,
  getBowlerAllowedMaxOvers,
  type CricketBatterStat,
  type CricketBowlerStat,
  type CricketInningsDetails,
  type CricketMatchState,
  type CricketScoreData,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";

interface CricketScorerSectionProps {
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

function emptyInnings(battingTeam: "team1" | "team2"): CricketInningsDetails {
  return {
    battingTeam,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wide: 0, noBall: 0, bye: 0, legBye: 0, penalty: 0 },
    batters: [],
    bowlers: [],
    fallOfWickets: [],
    partnership: { runs: 0, balls: 0 },
    oversLog: [],
    recentBalls: [],
  };
}

function upsertBatter(
  batters: CricketBatterStat[],
  name: string,
  updater: (b: CricketBatterStat) => CricketBatterStat
): CricketBatterStat[] {
  const idx = batters.findIndex((b) => b.name === name);
  if (idx === -1) {
    return [
      ...batters,
      updater({
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
      }),
    ];
  }
  return batters.map((b, i) => (i === idx ? updater(b) : b));
}

function upsertBowler(
  bowlers: CricketBowlerStat[],
  name: string,
  updater: (b: CricketBowlerStat) => CricketBowlerStat
): CricketBowlerStat[] {
  const idx = bowlers.findIndex((b) => b.name === name);
  if (idx === -1) {
    return [
      ...bowlers,
      updater({
        name,
        legalBalls: 0,
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
      }),
    ];
  }
  return bowlers.map((b, i) => (i === idx ? updater(b) : b));
}

export function CricketScorerSection({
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
}: CricketScorerSectionProps) {
  const { toast } = useToast();
  const [manualPass, setManualPass] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const [undoStack, setUndoStack] = React.useState<CricketScoreData[]>([]);
  const [wicketMode, setWicketMode] = React.useState(false);
  const [customRunsInput, setCustomRunsInput] = React.useState("");
  const [dismissalType, setDismissalType] = React.useState<
    "Bowled" | "Caught" | "Run Out" | "Stumped" | "Hit Wicket" | "Wall / Net Out" | "Retired Out"
  >("Bowled");
  const [fielderName, setFielderName] = React.useState("");
  const [runOutBatter, setRunOutBatter] = React.useState<"striker" | "nonStriker">("striker");
  const [subOutBySide, setSubOutBySide] = React.useState<{ team1: string; team2: string }>({
    team1: "",
    team2: "",
  });
  const [subInBySide, setSubInBySide] = React.useState<{ team1: string; team2: string }>({
    team1: "",
    team2: "",
  });

  const cricket = match.cricket;
  const isBoys = match.division === "boys";
  const maxSquadSize = isBoys ? 15 : 12;
  const playingSize = isBoys ? 11 : 9;
  const isFinal = Boolean(cricket.isFinal);
  const totalOvers = cricket.totalOvers ?? (isFinal ? 10 : 8);
  const maxOversPerBowler = cricket.maxOversPerBowler ?? (isFinal ? 4 : 3);
  const bowlingPattern = cricket.bowlingPattern;
  const powerplayOvers = cricket.powerplayOvers ?? 0;
  const stageLabel =
    cricket.stage === "final" || isFinal
      ? "Final"
      : cricket.stage === "semi_final"
        ? "Semi-Final"
        : isBoys
          ? "League"
          : "League / SF";
  const inningsNum: 1 | 2 = cricket.inningsNumber ?? 1;

  const saveCricketState = React.useCallback(
    async (nextMatch: MatchCenterRecord) => {
      const save = beginScoreSave(nextMatch.matchKey);
      setSaving(true);
      try {
        await save.ready;
        if (!save.latest()) return;
        const token = await getToken();
        const res = await fetch("/api/scorer/cricket", {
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
            cricket: nextMatch.cricket,
          }),
        });
        const data = await res.json();
        if (!save.latest()) return;
        if (!res.ok) throw new Error(data.error || "Could not save cricket");
        setMatch(current => current?.matchKey === nextMatch.matchKey ? data.match : current);
      } catch (err) {
        toast({
          title: "SYNC FAILED",
          description: err instanceof Error ? err.message : "Failed",
          variant: "destructive",
        });
      } finally {
        if (save.latest()) setSaving(false);
        save.finish();
      }
    },
    [getToken, setMatch, setSaving, toast, unlockedCode]
  );

  const commitCricket = React.useCallback(
    (nextCricket: CricketScoreData, pushUndo = false) => {
      if (pushUndo) {
        setUndoStack((prev) => [...prev.slice(-14), cricket]);
      }
      // Sync top-level team1 / team2 summary from innings1 & innings2
      const synced: CricketScoreData = { ...nextCricket };
      for (const inn of [synced.innings1, synced.innings2]) {
        if (!inn) continue;
        synced[inn.battingTeam] = {
          runs: inn.runs,
          wickets: inn.wickets,
          overs: formatBallsToOvers(inn.legalBalls),
          yetToBat: false,
        };
      }
      const nextMatch: MatchCenterRecord = { ...match, cricket: synced };
      setMatch(nextMatch);
      void saveCricketState(nextMatch);
    },
    [cricket, match, saveCricketState, setMatch]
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
      const existingList = cricket[listKey] ?? [];

      setScanningPlayer(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/scorer/cricket/scan-player", {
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

        commitCricket({
          ...cricket,
          [listKey]: [...existingList, player],
        });
        toast({
          title: "CRICKET PLAYER VERIFIED",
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
      commitCricket,
      cricket,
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

  const activeInningsKey = inningsNum === 2 ? "innings2" : "innings1";
  const defaultBatting: "team1" | "team2" =
    cricket.tossWinner && cricket.tossDecision
      ? cricket.tossWinner === match.team1Name
        ? cricket.tossDecision === "bat"
          ? "team1"
          : "team2"
        : cricket.tossDecision === "bat"
          ? "team2"
          : "team1"
      : "team1";

  const activeInnings: CricketInningsDetails =
    cricket[activeInningsKey] ??
    emptyInnings(
      inningsNum === 1
        ? defaultBatting
        : cricket.innings1?.battingTeam === "team1"
          ? "team2"
          : "team1"
    );

  const battingTeamSide = activeInnings.battingTeam;
  const bowlingTeamSide = battingTeamSide === "team1" ? "team2" : "team1";
  const battingSquad =
    (battingTeamSide === "team1" ? cricket.team1Playing : cricket.team2Playing) ??
    [];
  const bowlingSquad =
    (bowlingTeamSide === "team1" ? cricket.team1Playing : cricket.team2Playing) ??
    [];

  const togglePlaying9 = (side: "team1" | "team2", player: MatchPlayerEntry) => {
    const key = side === "team1" ? "team1Playing" : "team2Playing";
    const list = cricket[key] ?? [];
    const exists = list.some((p) => p.name === player.name);
    if (!exists && list.length >= playingSize) {
      toast({
        title: `${playingSize} PLAYING PLAYERS MAX`,
        description: `${isBoys ? "Boys" : "Girls"} Cricket plays ${playingSize} per side.`,
        variant: "destructive",
      });
      return;
    }
    const next = exists
      ? list.filter((p) => p.name !== player.name)
      : [...list, player];
    commitCricket({ ...cricket, [key]: next });
  };

  const handleSubstitutePlayer = (side: "team1" | "team2") => {
    const vKey = side === "team1" ? "team1VerifiedPlayers" : "team2VerifiedPlayers";
    const pKey = side === "team1" ? "team1Playing" : "team2Playing";
    const verified = cricket[vKey] ?? [];
    const playing = cricket[pKey] ?? [];
    const extras = verified.filter((v) => !playing.some((p) => p.name === v.name));

    const outName = subOutBySide[side] || playing[0]?.name || "";
    const inName = subInBySide[side] || extras[0]?.name || "";
    const inPlayer = extras.find((p) => p.name === inName);
    if (!outName || !inPlayer) {
      toast({
        title: "SELECT PLAYERS TO SUBSTITUTE",
        description: "Scan extra players first so a substitute is available.",
        variant: "destructive",
      });
      return;
    }

    const nextPlaying = playing.map((p) => (p.name === outName ? inPlayer : p));

    const updateInningsForSub = (inn?: CricketInningsDetails): CricketInningsDetails | undefined => {
      if (!inn) return inn;
      let nextInn = { ...inn };
      if (inn.battingTeam === side) {
        let nextBatters = [...inn.batters];
        const subbingActiveBatter =
          inn.currentStriker === outName || inn.currentNonStriker === outName;
        if (subbingActiveBatter) {
          nextBatters = nextBatters.map((b) =>
            b.name === outName && !b.isOut
              ? { ...b, isOut: true, dismissalText: "retired / substituted" }
              : b
          );
          if (!nextBatters.some((b) => b.name === inPlayer.name)) {
            nextBatters.push({
              name: inPlayer.name,
              runs: 0,
              balls: 0,
              fours: 0,
              sixes: 0,
              isOut: false,
            });
          }
        }
        nextInn = {
          ...nextInn,
          batters: nextBatters,
          currentStriker: inn.currentStriker === outName ? inPlayer.name : inn.currentStriker,
          currentNonStriker:
            inn.currentNonStriker === outName ? inPlayer.name : inn.currentNonStriker,
        };
      } else if (inn.currentBowler === outName) {
        nextInn = {
          ...nextInn,
          currentBowler: inPlayer.name,
        };
      }
      return nextInn;
    };

    commitCricket({
      ...cricket,
      [pKey]: nextPlaying,
      innings1: updateInningsForSub(cricket.innings1),
      innings2: updateInningsForSub(cricket.innings2),
    });
    setSubOutBySide((prev) => ({ ...prev, [side]: "" }));
    setSubInBySide((prev) => ({ ...prev, [side]: "" }));
    toast({
      title: "PLAYER SUBSTITUTED ✓",
      description: `${outName} → ${inPlayer.name} (${side === "team1" ? match.team1Name : match.team2Name})`,
    });
  };

  const applyDelivery = (opts: {
    kind: "legal" | "wide" | "noball" | "bye" | "legbye" | "dead";
    batRuns: number;
    isWicket?: boolean;
  }) => {
    const striker = activeInnings.currentStriker;
    const nonStriker = activeInnings.currentNonStriker;
    const bowler = activeInnings.currentBowler;

    if (!striker || !bowler) {
      toast({
        title: "SELECT STRIKER & BOWLER",
        description: "Pick Striker and Current Bowler before recording balls.",
        variant: "destructive",
      });
      return;
    }

    const bowlerStat = activeInnings.bowlers.find((b) => b.name === bowler);
    if (activeInnings.legalBalls > 0 && activeInnings.legalBalls % 6 === 0) {
      const completedOverNo = activeInnings.legalBalls / 6;
      const prevOverBowler = activeInnings.oversLog?.find(
        (o) => o.overNo === completedOverNo
      )?.bowler;
      if (prevOverBowler && prevOverBowler === bowler) {
        toast({
          title: "BOWLER MUST CHANGE",
          description: `${bowler} bowled Over ${completedOverNo} and cannot bowl two consecutive overs.`,
          variant: "destructive",
        });
        return;
      }
    }
    const allowedBowlerOvers = getBowlerAllowedMaxOvers(
      activeInnings.bowlers,
      bowler,
      maxOversPerBowler,
      bowlingPattern
    );
    const isLegalKind =
      opts.kind === "legal" || opts.kind === "bye" || opts.kind === "legbye";
    if (
      isLegalKind &&
      bowlerStat &&
      bowlerStat.legalBalls >= allowedBowlerOvers * 6
    ) {
      toast({
        title: "BOWLER MAX OVERS REACHED",
        description: `${bowler} has already bowled the max ${allowedBowlerOvers} overs allowed by the quota.`,
        variant: "destructive",
      });
      return;
    }

    if (activeInnings.legalBalls >= totalOvers * 6 && opts.kind !== "dead") {
      toast({
        title: "INNINGS OVERS COMPLETE",
        description: `All ${totalOvers} overs are completed.`,
        variant: "destructive",
      });
      return;
    }

    let nextInn: CricketInningsDetails = {
      ...activeInnings,
      batters: [...activeInnings.batters],
      bowlers: [...activeInnings.bowlers],
      fallOfWickets: [...(activeInnings.fallOfWickets ?? [])],
      partnership: activeInnings.partnership
        ? { ...activeInnings.partnership }
        : { runs: 0, balls: 0 },
      oversLog: [...(activeInnings.oversLog ?? [])],
      recentBalls: [...activeInnings.recentBalls],
      extras: { ...activeInnings.extras },
    };

    if (opts.kind === "dead") {
      nextInn.recentBalls = [...nextInn.recentBalls.slice(-17), "DB"];
      commitCricket(
        { ...cricket, matchState: "live", [activeInningsKey]: nextInn },
        true
      );
      return;
    }

    const wideBonus = opts.kind === "wide" ? 1 : 0;
    const totalRunsAdded = wideBonus + opts.batRuns;
    const isLegal = isLegalKind;
    const currentOverNo = Math.floor(activeInnings.legalBalls / 6) + 1;

    nextInn.runs += totalRunsAdded;
    if (isLegal) nextInn.legalBalls += 1;
    if (opts.kind === "wide") nextInn.extras.wide += totalRunsAdded;
    if (opts.kind === "noball") nextInn.extras.noBall += 1;
    if (opts.kind === "bye") nextInn.extras.bye = (nextInn.extras.bye ?? 0) + opts.batRuns;
    if (opts.kind === "legbye")
      nextInn.extras.legBye = (nextInn.extras.legBye ?? 0) + opts.batRuns;

    // Update batter stats (Wide does not count as ball faced; Bye/LegBye count ball faced but 0 bat runs)
    if (opts.kind !== "wide") {
      const batCredit =
        opts.kind === "bye" || opts.kind === "legbye" ? 0 : opts.batRuns;
      nextInn.batters = upsertBatter(nextInn.batters, striker, (b) => ({
        ...b,
        runs: b.runs + batCredit,
        balls: b.balls + (isLegal ? 1 : 0),
        fours: b.fours + (batCredit === 4 ? 1 : 0),
        sixes: b.sixes + (batCredit === 6 ? 1 : 0),
      }));
    }

    // Update bowler stats (Bye/LegBye do not count as runs conceded)
    const bowlerRunsCredit =
      opts.kind === "bye" || opts.kind === "legbye" ? 0 : totalRunsAdded;
    const bowlerGetsWicket =
      Boolean(opts.isWicket) &&
      dismissalType !== "Run Out" &&
      dismissalType !== "Retired Out";
    nextInn.bowlers = upsertBowler(nextInn.bowlers, bowler, (b) => ({
      ...b,
      legalBalls: b.legalBalls + (isLegal ? 1 : 0),
      runsConceded: b.runsConceded + bowlerRunsCredit,
      wides: b.wides + (opts.kind === "wide" ? 1 : 0),
      noBalls: b.noBalls + (opts.kind === "noball" ? 1 : 0),
      wickets: b.wickets + (bowlerGetsWicket ? 1 : 0),
    }));

    // Handle ball label & wicket
    let label = String(opts.batRuns);
    if (opts.kind === "wide") {
      label = opts.batRuns > 0 ? `Wd+${opts.batRuns}` : "Wd";
    } else if (opts.kind === "noball") {
      label = opts.batRuns > 0 ? `NB+${opts.batRuns}` : "NB";
    } else if (opts.kind === "bye") {
      label = `B${opts.batRuns}`;
    } else if (opts.kind === "legbye") {
      label = `LB${opts.batRuns}`;
    }

    if (opts.isWicket) {
      label = "W";
      nextInn.wickets += 1;
      const outName =
        dismissalType === "Run Out" && runOutBatter === "nonStriker" && nonStriker
          ? nonStriker
          : striker;

      let dismissalText = `${dismissalType.toLowerCase()} b ${bowler}`;
      if (dismissalType === "Caught") {
        dismissalText =
          fielderName && fielderName === bowler
            ? `c & b ${bowler}`
            : fielderName
              ? `c ${fielderName} b ${bowler}`
              : `c & b ${bowler}`;
      } else if (dismissalType === "Stumped") {
        dismissalText = fielderName ? `st ${fielderName} b ${bowler}` : `st b ${bowler}`;
      } else if (dismissalType === "Run Out") {
        dismissalText = fielderName ? `run out (${fielderName})` : "run out";
      } else if (dismissalType === "Wall / Net Out") {
        dismissalText = `wall/net out b ${bowler}`;
      } else if (dismissalType === "Retired Out") {
        dismissalText = "retired out";
      }

      nextInn.batters = upsertBatter(nextInn.batters, outName, (b) => ({
        ...b,
        isOut: true,
        dismissalText,
      }));
      nextInn.fallOfWickets = [
        ...(nextInn.fallOfWickets ?? []),
        {
          wicketNo: nextInn.wickets,
          runs: nextInn.runs,
          overs: formatBallsToOvers(nextInn.legalBalls),
          batterName: outName,
        },
      ];
      nextInn.partnership = { runs: 0, balls: 0 };
      if (outName === nonStriker) {
        nextInn.currentNonStriker = undefined;
      } else {
        nextInn.currentStriker = undefined;
      }
    } else {
      nextInn.partnership = {
        runs: (nextInn.partnership?.runs ?? 0) + totalRunsAdded,
        balls: (nextInn.partnership?.balls ?? 0) + (isLegal ? 1 : 0),
      };
      // Rotate strike on odd runs (1, 3, 5, etc.)
      if (opts.batRuns % 2 === 1 && nonStriker) {
        nextInn.currentStriker = nonStriker;
        nextInn.currentNonStriker = striker;
      }
    }

    // At the end of every legal over: rotate strike and require a new bowler
    const overJustCompleted = isLegal && nextInn.legalBalls % 6 === 0;
    if (overJustCompleted) {
      const sNow = nextInn.currentStriker;
      const nsNow = nextInn.currentNonStriker;
      if (sNow || nsNow) {
        nextInn.currentStriker = nsNow;
        nextInn.currentNonStriker = sNow;
      }
      nextInn.currentBowler = undefined;
    }

    // Update Over-by-Over summary
    const log = [...(nextInn.oversLog ?? [])];
    const lastOv = log[log.length - 1];
    if (lastOv && lastOv.overNo === currentOverNo) {
      log[log.length - 1] = {
        ...lastOv,
        bowler,
        runs: lastOv.runs + totalRunsAdded,
        wickets: lastOv.wickets + (opts.isWicket ? 1 : 0),
        balls: [...lastOv.balls, label],
      };
    } else {
      log.push({
        overNo: currentOverNo,
        bowler,
        runs: totalRunsAdded,
        wickets: opts.isWicket ? 1 : 0,
        balls: [label],
      });
    }
    nextInn.oversLog = log;
    nextInn.recentBalls = [...nextInn.recentBalls.slice(-17), label];

    // Free hit activates on No-Ball, clears on next legal ball
    const nextFreeHit =
      opts.kind === "noball" ? true : isLegal ? false : Boolean(cricket.freeHit);

    // Check auto-chase win in 2nd innings
    let nextMatchState: CricketMatchState = "live";
    let summaryNote = cricket.summaryNote ?? "";
    let winnerSide = cricket.winnerSide;
    if (inningsNum === 2 && cricket.innings1) {
      const target = cricket.innings1.runs + 1;
      if (nextInn.runs >= target) {
        nextMatchState = "completed";
        winnerSide = battingTeamSide;
        const winnerName =
          battingTeamSide === "team1" ? match.team1Name : match.team2Name;
        const wicketsLeft = Math.max(0, playingSize - 1 - nextInn.wickets);
        summaryNote = `${winnerName} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
      }
    }

    commitCricket(
      {
        ...cricket,
        matchState: nextMatchState,
        inningsNumber: inningsNum,
        freeHit: nextFreeHit,
        winnerSide,
        summaryNote,
        [activeInningsKey]: nextInn,
      },
      true
    );
    setWicketMode(false);
    setFielderName("");
    setRunOutBatter("striker");
    if (
      overJustCompleted &&
      nextInn.legalBalls < totalOvers * 6 &&
      nextMatchState !== "completed"
    ) {
      toast({
        title: `OVER ${currentOverNo} COMPLETE`,
        description: "Strike rotated. Select a new bowler for the next over.",
      });
    }
  };

  const applySubPenalty = (awardTo: "batting" | "bowling") => {
    const targetSide: "team1" | "team2" =
      awardTo === "batting"
        ? activeInnings.battingTeam
        : activeInnings.battingTeam === "team1"
          ? "team2"
          : "team1";
    const targetInningsKey =
      targetSide === activeInnings.battingTeam
        ? activeInningsKey
        : inningsNum === 2
          ? "innings1"
          : "innings2";
    const baseInn =
      targetInningsKey === activeInningsKey
        ? activeInnings
        : cricket[targetInningsKey] ?? emptyInnings(targetSide);

    const nextTargetInn: CricketInningsDetails = {
      ...baseInn,
      runs: baseInn.runs + 5,
      extras: {
        ...baseInn.extras,
        penalty: (baseInn.extras.penalty ?? 0) + 5,
      },
      recentBalls: [...baseInn.recentBalls.slice(-17), "PEN+5"],
    };

    const nextCricket: CricketScoreData = {
      ...cricket,
      [targetInningsKey]: nextTargetInn,
      [targetSide]: {
        ...cricket[targetSide],
        runs: nextTargetInn.runs,
        wickets: nextTargetInn.wickets,
        overs: formatBallsToOvers(nextTargetInn.legalBalls),
      },
    };
    commitCricket(nextCricket, true);
    toast({
      title: "+5 PENALTY RUNS AWARDED",
      description: `Awarded 5 runs to ${
        targetSide === "team1" ? match.team1Name : match.team2Name
      } for unauthorized substitute.`,
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    commitCricket(prev, false);
  };

  const handleStartInnings2 = () => {
    const secondBat: "team1" | "team2" =
      activeInnings.battingTeam === "team1" ? "team2" : "team1";
    commitCricket(
      {
        ...cricket,
        matchState: "live",
        inningsNumber: 2,
        freeHit: false,
        innings1: activeInnings,
        innings2: cricket.innings2 ?? emptyInnings(secondBat),
      },
      true
    );
  };

  const isTied =
    inningsNum === 2 &&
    cricket.innings1 &&
    cricket.innings2 &&
    cricket.innings1.runs === cricket.innings2.runs &&
    (cricket.innings2.legalBalls >= totalOvers * 6 || cricket.innings2.wickets >= playingSize - 1);

  return (
    <>
      {/* Step 2: Scan Whole Team Passes */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
              <QrCode className="h-5 w-5 text-fest-orange" />
              2. Scan {isBoys ? "Boys" : "Girls"} Cricket Passes (Max {maxSquadSize} per Team)
            </h2>
            <p className="text-xs text-fest-label">
              Verifies <strong>CRICKET</strong> registration, then pick Playing {playingSize} below.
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
            Scanning: {match.team1Name} ({(cricket.team1VerifiedPlayers ?? []).length}/{maxSquadSize})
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
            Scanning: {match.team2Name} ({(cricket.team2VerifiedPlayers ?? []).length}/{maxSquadSize})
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
            className="w-full shrink-0 rounded-xl bg-[var(--maroon)] px-4 py-2.5 font-display text-xs uppercase text-white sm:w-auto"
          >
            {scanningPlayer ? "Checking..." : "Verify Player"}
          </button>
        </form>

        {/* Pick Playing 9 */}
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
            const verified = cricket[vKey] ?? [];
            const playing = cricket[pKey] ?? [];
            const extras = verified.filter((v) => !playing.some((p) => p.name === v.name));
            const selectedOut = subOutBySide[side] || playing[0]?.name || "";
            const selectedIn = subInBySide[side] || extras[0]?.name || "";
            return (
              <div key={side} className="rounded-xl border border-fest-border bg-slate-50 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-display text-xs uppercase text-fest-deep">
                    {title} Playing {playingSize}
                  </span>
                  <span className="font-mono text-xs font-bold text-fest-orange">
                    {playing.length}/{playingSize} selected
                  </span>
                </div>
                {verified.length === 0 ? (
                  <p className="text-xs text-fest-label">Scan players above first.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {verified.map((p, idx) => {
                        const active = playing.some((x) => x.name === p.name);
                        return (
                          <div key={`${p.name}-${idx}`} className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => togglePlaying9(side, p)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                                active
                                  ? "border-emerald-600 bg-emerald-600 !text-white"
                                  : "border-fest-border bg-white text-fest-deep"
                              }`}
                            >
                              <UserCheck className="h-3 w-3" />
                              {p.name}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                commitCricket({
                                  ...cricket,
                                  [vKey]: verified.filter((_, i) => i !== idx),
                                })
                              }
                              className="rounded p-1 text-rose-500"
                              title="Remove"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {playing.length > 0 && extras.length > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                        <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                          <ArrowLeftRight className="h-3 w-3 text-[var(--maroon)]" />
                          Substitute Player ({extras.length} extra{extras.length === 1 ? "" : "s"} available)
                        </p>
                        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                          <select
                            value={selectedOut}
                            onChange={(e) =>
                              setSubOutBySide((prev) => ({ ...prev, [side]: e.target.value }))
                            }
                            aria-label={`Player Out for ${title}`}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                          >
                            {playing.map((p) => (
                              <option key={p.name} value={p.name}>
                                Out: {p.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={selectedIn}
                            onChange={(e) =>
                              setSubInBySide((prev) => ({ ...prev, [side]: e.target.value }))
                            }
                            aria-label={`Substitute In for ${title}`}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                          >
                            {extras.map((p) => (
                              <option key={p.name} value={p.name}>
                                In: {p.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleSubstitutePlayer(side)}
                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--maroon)] px-3 py-1.5 text-xs font-bold !text-white transition hover:opacity-90"
                          >
                            <ArrowLeftRight className="h-3 w-3" />
                            Swap
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Step 3: Toss & Stream (Overs & Bowler Limit applied automatically from schedule) */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg uppercase text-fest-deep">
            3. Toss &amp; Stream
          </h2>
          <span className="rounded-full bg-amber-100 px-3 py-1 font-mono text-[11px] font-bold text-amber-800">
            {stageLabel} · {totalOvers} Overs ·{" "}
            {bowlingPattern
              ? `Quota ${bowlingPattern.join("+")}`
              : `Max ${maxOversPerBowler}/Bowler`}
            {powerplayOvers > 0 ? ` · PP ${powerplayOvers} ov` : ""}
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">

          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Toss Winner &amp; Decision
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={cricket.tossWinner ?? ""}
                onChange={(e) =>
                  commitCricket({
                    ...cricket,
                    tossWinner: e.target.value || undefined,
                    matchState: cricket.matchState === "upcoming" ? "toss" : cricket.matchState,
                  })
                }
                className="rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
              >
                <option value="">Toss winner...</option>
                <option value={match.team1Name}>{match.team1Name}</option>
                <option value={match.team2Name}>{match.team2Name}</option>
              </select>
              <select
                value={cricket.tossDecision ?? "bat"}
                onChange={(e) =>
                  commitCricket({
                    ...cricket,
                    tossDecision: e.target.value as "bat" | "bowl",
                  })
                }
                className="rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
              >
                <option value="bat">Chose to Bat</option>
                <option value="bowl">Chose to Bowl</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Match Status
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {(["upcoming", "toss", "live", "completed"] as CricketMatchState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => commitCricket({ ...cricket, matchState: st })}
                  className={`min-h-[40px] rounded-xl border px-1 py-2 font-mono text-[10px] font-bold uppercase ${
                    cricket.matchState === st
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

      {/* Step 4: Ball-by-Ball Live Scorer */}
      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
              <Trophy className="h-5 w-5 text-fest-orange" />
              4. Innings {inningsNum}:{" "}
              {battingTeamSide === "team1" ? match.team1Name : match.team2Name} —{" "}
              {activeInnings.runs}/{activeInnings.wickets} (
              {formatBallsToOvers(activeInnings.legalBalls)}/{totalOvers} ov)
            </h2>
            {inningsNum === 2 && cricket.innings1 && (
              <p className="text-xs font-semibold text-amber-800">
                Target: {cricket.innings1.runs + 1} · Need{" "}
                {Math.max(0, cricket.innings1.runs + 1 - activeInnings.runs)} runs in{" "}
                {Math.max(0, totalOvers * 6 - activeInnings.legalBalls)} balls
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {powerplayOvers > 0 && activeInnings.legalBalls < powerplayOvers * 6 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 font-mono text-xs font-bold text-white">
                POWERPLAY ({powerplayOvers} OV)
              </span>
            )}
            {cricket.freeHit && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 font-mono text-xs font-bold text-white animate-pulse">
                <Zap className="h-3.5 w-3.5" /> FREE HIT
              </span>
            )}
            <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700">
              {saving ? "Syncing..." : "Auto-Sync Live ✓"}
            </span>
          </div>
        </div>

        {/* Striker, Non-Striker, Current Bowler */}
        <div className="mb-4 grid gap-2.5 md:grid-cols-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Striker *
            </label>
            <select
              value={activeInnings.currentStriker ?? ""}
              onChange={(e) => {
                const nextInn = { ...activeInnings, currentStriker: e.target.value || undefined };
                commitCricket({ ...cricket, [activeInningsKey]: nextInn });
              }}
              className="w-full rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">-- Select Striker --</option>
              {battingSquad.map((p, i) => {
                const stat = activeInnings.batters.find((b) => b.name === p.name);
                return (
                  <option key={`${p.name}-${i}`} value={p.name} disabled={stat?.isOut}>
                    {p.name} {stat ? `(${stat.runs} off ${stat.balls})` : ""}{" "}
                    {stat?.isOut ? "[OUT]" : ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Non-Striker
            </label>
            <select
              value={activeInnings.currentNonStriker ?? ""}
              onChange={(e) => {
                const nextInn = {
                  ...activeInnings,
                  currentNonStriker: e.target.value || undefined,
                };
                commitCricket({ ...cricket, [activeInningsKey]: nextInn });
              }}
              className="w-full rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">-- Select Non-Striker --</option>
              {battingSquad.map((p, i) => {
                const stat = activeInnings.batters.find((b) => b.name === p.name);
                return (
                  <option key={`${p.name}-${i}`} value={p.name} disabled={stat?.isOut}>
                    {p.name} {stat?.isOut ? "[OUT]" : ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
              Bowler (Max {maxOversPerBowler} ov)
            </label>
            <select
              value={activeInnings.currentBowler ?? ""}
              onChange={(e) => {
                const nextInn = { ...activeInnings, currentBowler: e.target.value || undefined };
                commitCricket({ ...cricket, [activeInningsKey]: nextInn });
              }}
              className="w-full rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-semibold"
            >
              <option value="">-- Select Bowler --</option>
              {bowlingSquad.map((p, i) => {
                const bStat = activeInnings.bowlers.find((b) => b.name === p.name);
                const allowedMax = getBowlerAllowedMaxOvers(
                  activeInnings.bowlers,
                  p.name,
                  maxOversPerBowler,
                  bowlingPattern
                );
                const maxed = (bStat?.legalBalls ?? 0) >= allowedMax * 6;
                const prevOverBowler =
                  activeInnings.legalBalls > 0 && activeInnings.legalBalls % 6 === 0
                    ? activeInnings.oversLog?.find(
                        (o) => o.overNo === activeInnings.legalBalls / 6
                      )?.bowler
                    : undefined;
                const bowledLastOver = prevOverBowler === p.name;
                return (
                  <option
                    key={`${p.name}-${i}`}
                    value={p.name}
                    disabled={maxed || bowledLastOver}
                  >
                    {p.name} ({formatBallsToOvers(bStat?.legalBalls ?? 0)}/{allowedMax} ov)
                    {maxed ? " [MAXED]" : bowledLastOver ? " [LAST OV]" : ""}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Current Over & Ball Tracker */}
        {(() => {
          const inningsFinished = activeInnings.legalBalls >= totalOvers * 6;
          const currentOverNum = inningsFinished
            ? totalOvers
            : Math.floor(activeInnings.legalBalls / 6) + 1;
          const ballsDoneInOver = inningsFinished ? 6 : activeInnings.legalBalls % 6;
          const nextBallNum = inningsFinished ? 6 : ballsDoneInOver + 1;
          const currentOverEntry = activeInnings.oversLog?.find(
            (o) => o.overNo === currentOverNum
          );
          const loggedBalls = currentOverEntry?.balls ?? [];
          const remainingDots = Math.max(0, 6 - ballsDoneInOver);

          return (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fest-border bg-amber-50/70 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[var(--maroon)] px-2.5 py-1 font-mono text-xs font-bold uppercase text-white">
                  Over {currentOverNum} / {totalOvers}
                </span>
                <span className="font-mono text-xs font-bold text-fest-deep">
                  {inningsFinished
                    ? "Innings Overs Complete (6/6)"
                    : `Ball ${ballsDoneInOver} of 6 done · Next: Ball ${nextBallNum}`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {loggedBalls.map((b, bIdx) => (
                  <span
                    key={`${b}-${bIdx}`}
                    className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-full border border-fest-border bg-white px-1.5 font-mono text-xs font-bold text-fest-deep"
                  >
                    {b}
                  </span>
                ))}
                {Array.from({ length: remainingDots }).map((_, dIdx) => (
                  <span
                    key={`rem-${dIdx}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-slate-400 text-[11px] font-bold text-slate-400"
                  >
                    •
                  </span>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Legal Runs Tap Pad */}
        <div className="mb-3">
          <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-fest-label">
            Legal Ball (Adds 1 Ball to Over)
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {[0, 1, 2, 3, 4, 6].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => applyDelivery({ kind: "legal", batRuns: r })}
                className={`min-h-[48px] rounded-xl border font-display text-lg transition ${
                  r === 4 || r === 6
                    ? "border-emerald-500 bg-emerald-600 text-white"
                    : "border-fest-border bg-white text-fest-deep hover:bg-amber-50"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={0}
              max={36}
              inputMode="numeric"
              value={customRunsInput}
              onChange={(e) => setCustomRunsInput(e.target.value)}
              placeholder="Rare runs (5, 7, 8, 9...)"
              className="w-44 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-semibold text-fest-deep outline-none focus:border-fest-orange"
            />
            <button
              type="button"
              onClick={() => {
                const parsed = Number.parseInt(customRunsInput.trim(), 10);
                if (!Number.isFinite(parsed) || parsed < 0 || parsed > 36) {
                  toast({
                    title: "INVALID RUNS",
                    description: "Enter a valid number of runs (0–36).",
                    variant: "destructive",
                  });
                  return;
                }
                applyDelivery({ kind: "legal", batRuns: parsed });
                setCustomRunsInput("");
              }}
              className="min-h-[38px] rounded-xl bg-[var(--maroon)] px-3.5 py-1.5 text-xs font-bold uppercase text-white"
            >
              Add Legal Runs
            </button>
          </div>
        </div>

        {/* Extras: Wide (+1), No-Ball (0 + bat runs + Free Hit), Dead Ball (0) */}
        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          <div>
            <div className="mb-1 font-mono text-[10px] font-bold uppercase text-fest-label">
              Wide (+1 Run + Extra Ball)
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[0, 1, 2, 4].map((extra) => (
                <button
                  key={`wd-${extra}`}
                  type="button"
                  onClick={() => applyDelivery({ kind: "wide", batRuns: extra })}
                  className="min-h-[42px] rounded-xl border border-amber-300 bg-amber-50 text-xs font-bold text-amber-900"
                >
                  {extra === 0 ? "Wd (+1)" : `Wd+${extra}`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 font-mono text-[10px] font-bold uppercase text-fest-label">
              No Ball (0 Penalty + Bat Runs + Free Hit) &amp; Dead Ball
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 1, 4, 6].map((bat) => (
                <button
                  key={`nb-${bat}`}
                  type="button"
                  onClick={() => applyDelivery({ kind: "noball", batRuns: bat })}
                  className="min-h-[42px] rounded-xl border border-sky-300 bg-sky-50 text-xs font-bold text-sky-900"
                >
                  {bat === 0 ? "NB (0)" : `NB+${bat}`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => applyDelivery({ kind: "dead", batRuns: 0 })}
                className="min-h-[42px] rounded-xl border border-slate-300 bg-slate-100 text-[11px] font-bold text-slate-700"
              >
                Dead
              </button>
            </div>
          </div>
        </div>

        {/* Byes & Leg Byes */}
        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          <div>
            <div className="mb-1 font-mono text-[10px] font-bold uppercase text-fest-label">
              Bye (Counts Ball · No Batter/Bowler Runs)
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((bRuns) => (
                <button
                  key={`b-${bRuns}`}
                  type="button"
                  onClick={() => applyDelivery({ kind: "bye", batRuns: bRuns })}
                  className="min-h-[38px] rounded-xl border border-teal-300 bg-teal-50 text-xs font-bold text-teal-900"
                >
                  B{bRuns}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 font-mono text-[10px] font-bold uppercase text-fest-label">
              Leg Bye (Counts Ball · No Batter/Bowler Runs)
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((lbRuns) => (
                <button
                  key={`lb-${lbRuns}`}
                  type="button"
                  onClick={() => applyDelivery({ kind: "legbye", batRuns: lbRuns })}
                  className="min-h-[38px] rounded-xl border border-indigo-300 bg-indigo-50 text-xs font-bold text-indigo-900"
                >
                  LB{lbRuns}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Unauthorized Substitute Penalty (+5 Runs) */}
        <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50/70 p-2.5">
          <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-rose-800">
            Unauthorized Substitute Penalty (+5 Runs to Opponent)
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applySubPenalty("batting")}
              className="min-h-[38px] rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-800"
            >
              +5 to {battingTeamSide === "team1" ? match.team1Name : match.team2Name} (Batting)
            </button>
            <button
              type="button"
              onClick={() => applySubPenalty("bowling")}
              className="min-h-[38px] rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-800"
            >
              +5 to {battingTeamSide === "team1" ? match.team2Name : match.team1Name} (Fielding)
            </button>
          </div>
        </div>

        {/* Wicket + Swap Strike + Undo + Innings Switch */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWicketMode((v) => !v)}
            className="min-h-[42px] rounded-xl bg-rose-600 px-4 py-2 font-display text-xs uppercase text-white"
          >
            + Wicket
          </button>

          <button
            type="button"
            disabled={!activeInnings.currentStriker || !activeInnings.currentNonStriker}
            onClick={() => {
              const nextInn: CricketInningsDetails = {
                ...activeInnings,
                currentStriker: activeInnings.currentNonStriker,
                currentNonStriker: activeInnings.currentStriker,
              };
              commitCricket({ ...cricket, [activeInningsKey]: nextInn }, true);
            }}
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-bold text-fest-deep disabled:opacity-40"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Swap Strike
          </button>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-fest-border bg-white px-3.5 py-2 text-xs font-bold text-fest-deep disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Undo Ball
          </button>

          {inningsNum === 1 && (
            <button
              type="button"
              onClick={handleStartInnings2}
              className="ml-auto min-h-[42px] rounded-xl bg-[var(--maroon)] px-4 py-2 font-display text-xs uppercase text-white"
            >
              Start 2nd Innings →
            </button>
          )}
        </div>

        {wicketMode && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 space-y-2.5">
            {cricket.freeHit && (
              <p className="text-xs font-bold text-rose-700">
                FREE HIT active — only Run Out is allowed!
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={dismissalType}
                onChange={(e) =>
                  setDismissalType(
                    e.target.value as
                      | "Bowled"
                      | "Caught"
                      | "Run Out"
                      | "Stumped"
                      | "Hit Wicket"
                      | "Wall / Net Out"
                      | "Retired Out"
                  )
                }
                className="rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                {!cricket.freeHit && <option value="Bowled">Bowled</option>}
                {!cricket.freeHit && <option value="Caught">Caught</option>}
                <option value="Run Out">Run Out</option>
                {!cricket.freeHit && <option value="Stumped">Stumped</option>}
                {!cricket.freeHit && <option value="Hit Wicket">Hit Wicket</option>}
                {!cricket.freeHit && <option value="Wall / Net Out">Wall / Net Out</option>}
                {!cricket.freeHit && <option value="Retired Out">Retired Out</option>}
              </select>

              {(dismissalType === "Caught" ||
                dismissalType === "Run Out" ||
                dismissalType === "Stumped") && (
                <select
                  value={fielderName}
                  onChange={(e) => setFielderName(e.target.value)}
                  className="rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="">-- Optional: Fielder --</option>
                  {bowlingSquad.map((p, i) => (
                    <option key={`fld-${p.name}-${i}`} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}

              {dismissalType === "Run Out" && activeInnings.currentNonStriker && (
                <select
                  value={runOutBatter}
                  onChange={(e) =>
                    setRunOutBatter(e.target.value as "striker" | "nonStriker")
                  }
                  className="rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="striker">
                    Out: {activeInnings.currentStriker || "Striker"}
                  </option>
                  <option value="nonStriker">
                    Out: {activeInnings.currentNonStriker}
                  </option>
                </select>
              )}

              <button
                type="button"
                onClick={() =>
                  applyDelivery({
                    kind: dismissalType === "Retired Out" ? "dead" : "legal",
                    batRuns: 0,
                    isWicket: true,
                  })
                }
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white"
              >
                Confirm Out
              </button>
            </div>
          </div>
        )}

        {/* Recent Balls */}
        {activeInnings.recentBalls.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <span className="font-mono text-[10px] font-bold uppercase text-fest-label">
              Recent:
            </span>
            {activeInnings.recentBalls.map((b, i) => (
              <span
                key={`${b}-${i}`}
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                  b === "W"
                    ? "bg-rose-600 text-white"
                    : b === "4" || b === "6"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-800"
                }`}
              >
                {b}
              </span>
            ))}
          </div>
        )}

        {/* Super Over (1 Over Tie-Breaker) */}
        {(isTied || cricket.superOver?.active) && (
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
            <div className="mb-2 font-display text-base uppercase text-fest-deep">
              🔥 Tie-Breaker: 1-Over Super Over
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold">{match.team1Name}:</span>
                <input
                  type="number"
                  min={0}
                  value={cricket.superOver?.team1Runs ?? 0}
                  onChange={(e) =>
                    commitCricket({
                      ...cricket,
                      superOver: {
                        active: true,
                        team1Runs: Number(e.target.value) || 0,
                        team1Wickets: cricket.superOver?.team1Wickets ?? 0,
                        team1Balls: cricket.superOver?.team1Balls ?? 6,
                        team2Runs: cricket.superOver?.team2Runs ?? 0,
                        team2Wickets: cricket.superOver?.team2Wickets ?? 0,
                        team2Balls: cricket.superOver?.team2Balls ?? 6,
                      },
                    })
                  }
                  className="w-20 rounded-lg border bg-white px-2 py-1 text-sm font-bold"
                />
                <span className="text-xs">runs</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold">{match.team2Name}:</span>
                <input
                  type="number"
                  min={0}
                  value={cricket.superOver?.team2Runs ?? 0}
                  onChange={(e) =>
                    commitCricket({
                      ...cricket,
                      superOver: {
                        active: true,
                        team1Runs: cricket.superOver?.team1Runs ?? 0,
                        team1Wickets: cricket.superOver?.team1Wickets ?? 0,
                        team1Balls: cricket.superOver?.team1Balls ?? 6,
                        team2Runs: Number(e.target.value) || 0,
                        team2Wickets: cricket.superOver?.team2Wickets ?? 0,
                        team2Balls: cricket.superOver?.team2Balls ?? 6,
                      },
                    })
                  }
                  className="w-20 rounded-lg border bg-white px-2 py-1 text-sm font-bold"
                />
                <span className="text-xs">runs</span>
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
