"use client";

import { createFrameSampler } from "@/lib/scan-frame";
import { beginScoreSave } from "@/lib/score-save";
import * as React from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Save,
  Shield,
  Timer,
  Trash2,
  Trophy,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import jsQR from "@/lib/jsqr";
import { auth } from "@/lib/firebase";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import {
  loginWithEmailPassword,
  logoutFirebase,
  signInWithGoogle,
} from "@/lib/auth-service";
import { useToast } from "@/hooks/use-toast";
import {
  canAccessDivision,
  canAccessSport,
  type AdminAccessProfile,
  type DivisionScope,
} from "@/lib/admin-access";
import { getSportMaxPlayers } from "@/lib/fest";
import { TugOfWarScorerSection } from "@/components/scorer/TugOfWarScorerSection";
import { CricketScorerSection } from "@/components/scorer/CricketScorerSection";
import { CarromScorerSection } from "@/components/scorer/CarromScorerSection";
import { FootballScorerSection } from "@/components/scorer/FootballScorerSection";
import { PickleballScorerSection } from "@/components/scorer/PickleballScorerSection";
import { ThrowballScorerSection } from "@/components/scorer/ThrowballScorerSection";
import { RacketScorerSection } from "@/components/scorer/RacketScorerSection";
import { VolleyballScorerSection } from "@/components/scorer/VolleyballScorerSection";
import { KhoKhoScorerSection } from "@/components/scorer/KhoKhoScorerSection";
import {
  buildMatchSlug,
  buildMatchUrl,
  computeChessTotals,
  computeClockRemainingSec,
  parseVsTeams,
  type ChessBoardResult,
  type ChessMatchState,
  type ChessWhiteSide,
  type MatchCenterRecord,
  type MatchPlayerEntry,
} from "@/lib/match-scoring";
import type { ScheduleDay } from "@/lib/schedule";

interface MatchOption {
  division: DivisionScope;
  sport: string;
  matchSlug: string;
  matchNo: string;
  day: string;
  time: string;
  label: string;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function MatchScorerDashboard() {
  const { toast } = useToast();
  const [firebaseUser, setFirebaseUser] = React.useState<User | null>(null);
  const authUidRef = React.useRef<string | null>(null);
  const [authLoading, setAuthLoading] = React.useState(true);
  const [scorer, setScorer] = React.useState<AdminAccessProfile | null>(null);
  const [accessError, setAccessError] = React.useState<string | null>(null);
  const [checkingAccess, setCheckingAccess] = React.useState(false);

  const [emailInput, setEmailInput] = React.useState("");
  const [passwordInput, setPasswordInput] = React.useState("");
  const [loginBusy, setLoginBusy] = React.useState(false);
  const [loginError, setLoginError] = React.useState<string | null>(null);

  const [sportType, setSportType] = React.useState<"CHESS" | "CARROM" | "TUG OF WAR" | "CRICKET" | "FOOTBALL" | "PICKLE BALL" | "THROW BALL" | "TABLE TENNIS" | "BADMINTON" | "VOLLEYBALL" | "KHO-KHO">("CHESS");
  const [division, setDivision] = React.useState<DivisionScope>("boys");
  const customScanHandlerRef = React.useRef<((raw: string) => void) | null>(null);
  const registerScanHandler = React.useCallback((fn: (raw: string) => void) => {
    customScanHandlerRef.current = fn;
  }, []);
  const [matchOptions, setMatchOptions] = React.useState<MatchOption[]>([]);
  const [selectedSlug, setSelectedSlug] = React.useState("");
  const [codeInput, setCodeInput] = React.useState("");
  const [unlockedCode, setUnlockedCode] = React.useState<string | null>(null);
  const [verifyingCode, setVerifyingCode] = React.useState(false);
  const [match, setMatch] = React.useState<MatchCenterRecord | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Player pass scanner state
  const [scanTargetTeam, setScanTargetTeam] = React.useState<"team1" | "team2">("team1");
  const [manualPassInput, setManualPassInput] = React.useState("");
  const [scanningPlayer, setScanningPlayer] = React.useState(false);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const lastScanRef = React.useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const [cameraOn, setCameraOn] = React.useState(false);
  const [lookingUpPlayer, setLookingUpPlayer] = React.useState(false);
  const [pendingScan, setPendingScan] = React.useState<{
    rawCode: string;
    registeredForSport: boolean;
    sportWarning?: string;
    details: {
      name: string;
      grNo: string;
      passNo: string;
      branch: string;
      gender: string;
      sports: string[];
      photoUrl?: string;
    };
  } | null>(null);
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  const getToken = React.useCallback(async () => {
    const current = auth?.currentUser;
    if (!current) throw new Error("Not signed in");
    return current.getIdToken();
  }, []);

  const verifyScorerAccess = React.useCallback(async (user: User) => {
    setCheckingAccess(true);
    setAccessError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/scorer/me", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (auth?.currentUser?.uid !== user.uid) return;
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) setScorer(null);
        setAccessError(
          data.error || "Your account is not listed in Scoring Coordinators."
        );
        return;
      }
      setScorer(data.scorer);
      if (!canAccessDivision(data.scorer, "boys") && canAccessDivision(data.scorer, "girls")) {
        setDivision("girls");
      }
      if (canAccessSport(data.scorer, "CRICKET")) {
        setSportType(current => canAccessSport(data.scorer, current) ? current : "CRICKET");
      }
    } catch {
      if (auth?.currentUser?.uid === user.uid) setAccessError("Could not verify scoring access.");
    } finally {
      if (auth?.currentUser?.uid === user.uid) setCheckingAccess(false);
    }
  }, []);

  React.useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      const uid = user?.uid ?? null;
      if (authUidRef.current !== uid) {
        authUidRef.current = uid;
        setUnlockedCode(null);
        setCodeInput("");
        setMatch(null);
      }
      setFirebaseUser(user);
      setScorer(current => current?.uid === user?.uid ? current : null);
      setAuthLoading(false);
      if (user) verifyScorerAccess(user);
      else {
        setCheckingAccess(false);
        setScorer(null);
        setAccessError(null);
      }
    });
    return () => unsub();
  }, [verifyScorerAccess]);

  const hasScoringAccess = Boolean(scorer);

  // Load fixtures when the selected division or sport changes.
  React.useEffect(() => {
    if (!hasScoringAccess) return;
    let active = true;
    fetch(`/api/schedule?division=${division}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const days: ScheduleDay[] = data?.days ?? [];
        const list: MatchOption[] = [];
        for (const d of days) {
          for (const s of d.sports) {
            if (s.name.trim().toUpperCase() !== sportType) continue;
            for (const m of s.matches) {
              for (const p of m.pairings) {
                const parsed = parseVsTeams(p.label);
                if (!parsed) continue;
                list.push({
                  division,
                  sport: s.name,
                  matchSlug: buildMatchSlug(parsed.team1, parsed.team2, m.no),
                  matchNo: m.no,
                  day: d.day,
                  time: m.time,
                  label: `${d.day} · Match ${m.no} (${m.time}): ${parsed.team1} VS ${parsed.team2}`,
                });
              }
            }
          }
        }
        setMatchOptions(list);
        setSelectedSlug(current =>
          list.some(option => option.matchSlug === current) ? current : list[0]?.matchSlug ?? ""
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [division, hasScoringAccess, sportType]);

  // Tick local clock while match or any board clock is running
  React.useEffect(() => {
    const anyBoardRunning = match?.chess?.boards?.some(
      (b) => b.clockStatus === "running"
    );
    if (match?.chess?.clockStatus !== "running" && !anyBoardRunning) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [match?.chess?.clockStatus, match?.chess?.boards]);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  }, []);

  React.useEffect(() => () => stopCamera(), [stopCamera]);

  const handleUnlockMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlug || unlockedCode) return;
    const uid = authUidRef.current;
    setVerifyingCode(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/scorer/verify-code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          division,
          sport:
            sportType === "TUG OF WAR"
              ? "tugofwar"
              : sportType === "CRICKET"
                ? "cricket"
                : sportType === "CARROM"
                  ? "carrom"
                  : sportType === "FOOTBALL"
                    ? "football"
                    : sportType === "PICKLE BALL"
                      ? "pickle-ball"
                      : sportType === "THROW BALL"
                        ? "throw-ball"
                        : sportType === "TABLE TENNIS"
                          ? "table-tennis"
                          : sportType === "BADMINTON"
                            ? "badminton"
                            : sportType === "VOLLEYBALL"
                              ? "volleyball"
                              : sportType === "KHO-KHO"
                                ? "kho-kho"
                                : "chess",
          matchSlug: selectedSlug,
          code: codeInput.trim(),
        }),
      });
      const data = await res.json();
      if (authUidRef.current !== uid) return;
      if (!res.ok) throw new Error(data.error || "Invalid 6-digit code");
      setUnlockedCode(codeInput.trim());
      setMatch(data.match);
      toast({
        title: "MATCH UNLOCKED",
        description: "6-digit code verified. Scan players' passes to begin.",
      });
    } catch (err) {
      toast({
        title: "CODE REJECTED",
        description: err instanceof Error ? err.message : "Invalid code",
        variant: "destructive",
      });
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleScanPlayer = React.useCallback(
    async (rawPass: string) => {
      if (!match || !unlockedCode || scanningPlayer) return;
      const cleaned = rawPass.trim();
      if (!cleaned) return;

      const listKey =
        scanTargetTeam === "team1"
          ? "team1VerifiedPlayers"
          : "team2VerifiedPlayers";
      const existingList = match.chess?.[listKey] ?? [];
      if (existingList.length >= 5) {
        toast({
          title: "FULL SQUAD SCANNED",
          description: "All 5 Chess squad players are already scanned for this team.",
          variant: "destructive",
        });
        return;
      }

      setScanningPlayer(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/scorer/chess/scan-player", {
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
          throw new Error(data.error || "Player pass verification failed");
        }

        const scannedPlayer: MatchPlayerEntry = data.player;
        if (existingList.some((p) => p.name === scannedPlayer.name)) {
          toast({
            title: "ALREADY ADDED",
            description: `${scannedPlayer.name} is already verified for this match.`,
          });
          return;
        }

        setMatch((prev) => {
          if (!prev?.chess) return prev;
          const nextList = [...(prev.chess[listKey] ?? []), scannedPlayer];
          const nextMatch: MatchCenterRecord = {
            ...prev,
            chess: {
              ...prev.chess,
              [listKey]: nextList,
            },
          };
          void saveChessState(nextMatch);
          return nextMatch;
        });

        toast({
          title: "CHESS PLAYER VERIFIED",
          description: `${scannedPlayer.name} verified. Select their board below.`,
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
    [getToken, match, scanTargetTeam, scanningPlayer, toast, unlockedCode]
  );

  const getMatchVerifiedPlayers = React.useCallback(
    (m: MatchCenterRecord): MatchPlayerEntry[] => {
      const sp = m.sport.trim().toUpperCase();
      if (sp === "CHESS") {
        return [...(m.chess?.team1VerifiedPlayers ?? []), ...(m.chess?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "CARROM") {
        return [...(m.carrom?.team1VerifiedPlayers ?? []), ...(m.carrom?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "TUG OF WAR") {
        return [...(m.tugOfWar?.team1VerifiedPlayers ?? []), ...(m.tugOfWar?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "FOOTBALL") {
        return [...(m.football?.team1VerifiedPlayers ?? []), ...(m.football?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "PICKLE BALL") {
        return [...(m.pickleball?.team1VerifiedPlayers ?? []), ...(m.pickleball?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "THROW BALL") {
        return [...(m.throwball?.team1VerifiedPlayers ?? []), ...(m.throwball?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "TABLE TENNIS") {
        return [...(m.tableTennis?.team1VerifiedPlayers ?? []), ...(m.tableTennis?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "BADMINTON") {
        return [...(m.badminton?.team1VerifiedPlayers ?? []), ...(m.badminton?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "VOLLEYBALL") {
        return [...(m.volleyball?.team1VerifiedPlayers ?? []), ...(m.volleyball?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "KHO-KHO" || sp === "KHO KHO") {
        return [...(m.khoKho?.team1VerifiedPlayers ?? []), ...(m.khoKho?.team2VerifiedPlayers ?? [])];
      }
      if (sp === "CRICKET") {
        return [
          ...(m.cricket?.team1Playing ?? []),
          ...(m.cricket?.team2Playing ?? []),
        ];
      }
      return [];
    },
    []
  );

  const getCurrentVerifiedCount = React.useCallback(
    (m: MatchCenterRecord, team: "team1" | "team2"): number => {
      const sp = m.sport.trim().toUpperCase();
      const key = team === "team1" ? "team1VerifiedPlayers" : "team2VerifiedPlayers";
      if (sp === "CHESS") return m.chess?.[key]?.length ?? 0;
      if (sp === "CARROM") return m.carrom?.[key]?.length ?? 0;
      if (sp === "TUG OF WAR") return m.tugOfWar?.[key]?.length ?? 0;
      if (sp === "FOOTBALL") return m.football?.[key]?.length ?? 0;
      if (sp === "PICKLE BALL") return m.pickleball?.[key]?.length ?? 0;
      if (sp === "THROW BALL") return m.throwball?.[key]?.length ?? 0;
      if (sp === "TABLE TENNIS") return m.tableTennis?.[key]?.length ?? 0;
      if (sp === "BADMINTON") return m.badminton?.[key]?.length ?? 0;
      if (sp === "VOLLEYBALL") return m.volleyball?.[key]?.length ?? 0;
      if (sp === "KHO-KHO" || sp === "KHO KHO") return m.khoKho?.[key]?.length ?? 0;
      if (sp === "CRICKET") {
        const playingKey = team === "team1" ? "team1Playing" : "team2Playing";
        return m.cricket?.[playingKey]?.length ?? 0;
      }
      return 0;
    },
    []
  );

  const previewAndConfirmScan = React.useCallback(
    async (rawCode: string) => {
      const cleaned = rawCode.trim();
      if (!cleaned || !match || !unlockedCode || lookingUpPlayer || pendingScan) return;
      const maxPlayers = getSportMaxPlayers(match.division, match.sport);
      const currentCount = getCurrentVerifiedCount(match, scanTargetTeam);
      if (maxPlayers !== null && currentCount >= maxPlayers) {
        toast({
          title: "MAX SQUAD LIMIT REACHED",
          description: `Only ${maxPlayers} players can be scanned for ${match.sport}.`,
          variant: "destructive",
        });
        return;
      }
      setLookingUpPlayer(true);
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
            passId: cleaned,
            preview: true,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Player pass lookup failed");
        }
        const scannedName = String(data.details?.name ?? "").trim().toLowerCase();
        const alreadyInMatch =
          Boolean(scannedName) &&
          getMatchVerifiedPlayers(match).some(
            (p) => p.name.trim().toLowerCase() === scannedName
          );
        if (alreadyInMatch) {
          toast({
            title: "ALREADY SCANNED IN THIS MATCH",
            description: `${data.details.name} has already scanned their pass in this game and cannot scan again.`,
            variant: "destructive",
          });
          return;
        }
        setPendingScan({
          rawCode: cleaned,
          registeredForSport: Boolean(data.registeredForSport),
          sportWarning: data.sportWarning,
          details: data.details,
        });
      } catch (err) {
        toast({
          title: "SCAN FAILED",
          description: err instanceof Error ? err.message : "Could not read pass",
          variant: "destructive",
        });
      } finally {
        setLookingUpPlayer(false);
      }
    },
    [
      getCurrentVerifiedCount,
      getMatchVerifiedPlayers,
      getToken,
      lookingUpPlayer,
      match,
      pendingScan,
      scanTargetTeam,
      toast,
      unlockedCode,
    ]
  );

  // Camera QR loop
  React.useEffect(() => {
    if (!cameraOn || pendingScan || lookingUpPlayer) return;
    let rafId = 0;
    let active = true;
    const sample = createFrameSampler();
    const tick = () => {
      if (!active) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && sample(video, canvas)) {
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, canvas.width, canvas.height, {
            inversionAttempts: "attemptBoth",
          });
          if (code?.data) {
            const now = Date.now();
            if (
              !pendingScan &&
              (code.data !== lastScanRef.current.code ||
                now - lastScanRef.current.at > 3000)
            ) {
              lastScanRef.current = { code: code.data, at: now };
              void previewAndConfirmScan(code.data);
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [cameraOn, pendingScan, lookingUpPlayer, previewAndConfirmScan]);

  const startCamera = async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "CAMERA UNAVAILABLE",
        description: "Camera access requires HTTPS or localhost. Use manual Pass ID / GR input below.",
        variant: "destructive",
      });
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraOn(true);
    } catch {
      toast({
        title: "CAMERA UNAVAILABLE",
        description: "Allow camera permission or use the manual Pass ID / GR input below.",
        variant: "destructive",
      });
    }
  };

  // Attach MediaStream after <video> mounts into the DOM when cameraOn becomes true
  React.useEffect(() => {
    if (!cameraOn) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    video.setAttribute("playsinline", "true");
    void video.play().catch(() => {});
  }, [cameraOn]);

  const saveChessState = async (nextMatch?: MatchCenterRecord) => {
    const target = nextMatch ?? match;
    if (!target?.chess || !unlockedCode) return;
    const save = beginScoreSave(target.matchKey);
    setSaving(true);
    try {
      await save.ready;
      if (!save.latest()) return;
      const token = await getToken();
      const res = await fetch("/api/scorer/chess", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          division: target.division,
          sport: target.sport,
          matchSlug: target.matchSlug,
          code: unlockedCode,
          venue: target.venue ?? "",
          streamUrl: target.streamUrl ?? "",
          chess: target.chess,
        }),
      });
      const data = await res.json();
      if (!save.latest()) return;
      if (!res.ok) throw new Error(data.error || "Could not save chess score");
      setMatch(current => current?.matchKey === target.matchKey ? data.match : current);
      toast({
        title: "LIVE CHESS UPDATED",
        description: "Public match page updated.",
      });
    } catch (err) {
      toast({
        title: "SAVE FAILED",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      if (save.latest()) setSaving(false);
      save.finish();
    }
  };

  const getRemainingSec = () => {
    const c = match?.chess;
    if (!c) return 1200;
    if (c.clockStatus === "running" && c.clockStartedAt) {
      const base = c.clockRemainingSec ?? c.clockDurationSec ?? 1200;
      const elapsed = Math.max(
        0,
        Math.floor((nowMs - new Date(c.clockStartedAt).getTime()) / 1000)
      );
      return Math.max(0, base - elapsed);
    }
    return c.clockRemainingSec ?? c.clockDurationSec ?? 1200;
  };

  const handleClockAction = (action: "start" | "pause" | "reset") => {
    if (!match?.chess) return;
    let nextChess = { ...match.chess };
    if (action === "start") {
      nextChess = {
        ...nextChess,
        matchState: "live",
        clockStatus: "running",
        clockStartedAt: new Date().toISOString(),
        clockRemainingSec:
          nextChess.clockStatus === "paused"
            ? getRemainingSec()
            : nextChess.clockDurationSec || 1200,
      };
    } else if (action === "pause") {
      nextChess = {
        ...nextChess,
        clockStatus: "paused",
        clockRemainingSec: getRemainingSec(),
      };
    } else {
      nextChess = {
        ...nextChess,
        clockStatus: "idle",
        clockStartedAt: undefined,
        clockRemainingSec: 1200,
      };
    }
    const nextMatch = { ...match, chess: nextChess };
    setMatch(nextMatch);
    saveChessState(nextMatch);
  };

  const handleBoardClockAction = (
    boardIdx: number,
    action: "start" | "pause" | "reset"
  ) => {
    if (!match?.chess) return;
    const boards = match.chess.boards.map((b, i) => {
      if (i !== boardIdx) return b;
      const rem = computeClockRemainingSec(b, nowMs, 1200);
      if (action === "start") {
        return {
          ...b,
          clockStatus: "running" as const,
          clockStartedAt: new Date().toISOString(),
          clockDurationSec: b.clockDurationSec || 1200,
          clockRemainingSec: b.clockStatus === "paused" ? rem : b.clockDurationSec || 1200,
        };
      }
      if (action === "pause") {
        return {
          ...b,
          clockStatus: "paused" as const,
          clockRemainingSec: rem,
        };
      }
      return {
        ...b,
        clockStatus: "idle" as const,
        clockStartedAt: undefined,
        clockDurationSec: 1200,
        clockRemainingSec: 1200,
      };
    });
    const nextMatch: MatchCenterRecord = {
      ...match,
      chess: {
        ...match.chess,
        matchState: action === "start" ? "live" : match.chess.matchState,
        boards,
      },
    };
    setMatch(nextMatch);
    void saveChessState(nextMatch);
  };

  if (authLoading || (checkingAccess && !scorer)) {
    return (
      <NewUiShell hideFooter>
        <div className="flex min-h-[60vh] w-full flex-col items-center justify-center p-6">
          <div
            className="h-9 w-9 animate-spin rounded-full border-2 border-t-transparent"
            style={{ borderColor: "var(--maroon)", borderTopColor: "transparent" }}
          />
          <p className="mt-3 text-xs font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>
            Verifying Scorer Access...
          </p>
        </div>
      </NewUiShell>
    );
  }

  if (!firebaseUser) {
    return (
      <NewUiShell hideFooter>
        <div className="flex min-h-[70vh] w-full items-center justify-center p-4">
          <div
            className="w-full max-w-md rounded-[18px] border p-7 shadow-[0_14px_34px_rgba(27,15,17,0.09)]"
            style={{ background: "var(--card)", borderColor: "var(--line)", color: "var(--ink)" }}
          >
            <div className="mb-5 text-center">
              <div
                className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm"
                style={{ background: "var(--maroon)" }}
              >
                <Trophy className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
                Match Scorer Portal
              </h1>
              <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                Sign in with an authorized Scoring Coordinator account.
              </p>
            </div>
            {loginError && (
              <div className="mb-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {loginError}
              </div>
            )}
            <button
              type="button"
              disabled={loginBusy}
              onClick={async () => {
                setLoginBusy(true);
                setLoginError(null);
                const res = await signInWithGoogle();
                if (!res.ok) setLoginError(res.error || "Sign-in failed");
                setLoginBusy(false);
              }}
              className="mb-4 w-full rounded-xl border px-4 py-2.5 text-sm font-bold transition hover:opacity-80"
              style={{
                borderColor: "var(--line)",
                background: "var(--surface-warm)",
                color: "var(--ink)",
              }}
            >
              Continue with Google
            </button>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setLoginBusy(true);
                setLoginError(null);
                const res = await loginWithEmailPassword(emailInput, passwordInput);
                if (!res.ok) setLoginError(res.error || "Sign-in failed");
                setLoginBusy(false);
              }}
              className="space-y-3"
            >
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Email address"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                style={{ borderColor: "var(--line)", background: "var(--surface-raised)", color: "var(--ink)" }}
              />
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                style={{ borderColor: "var(--line)", background: "var(--surface-raised)", color: "var(--ink)" }}
              />
              <button
                type="submit"
                disabled={loginBusy}
                className="w-full rounded-xl px-4 py-2.5 text-sm font-bold uppercase tracking-wider text-white transition hover:opacity-90"
                style={{ background: "var(--maroon)" }}
              >
                {loginBusy ? "Signing In..." : "Sign In"}
              </button>
            </form>
          </div>
        </div>
      </NewUiShell>
    );
  }

  if (!scorer) {
    return (
      <NewUiShell hideFooter>
        <div className="flex min-h-[70vh] w-full items-center justify-center p-4">
          <div
            className="w-full max-w-md rounded-[18px] border p-7 text-center shadow-[0_14px_34px_rgba(27,15,17,0.09)]"
            style={{ background: "var(--card)", borderColor: "var(--line)", color: "var(--ink)" }}
          >
            <Shield className="mx-auto h-10 w-10" style={{ color: "var(--maroon)" }} />
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
              Scoring Access Required
            </h1>
            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>{accessError}</p>
            <p className="mt-3 text-xs font-semibold" style={{ color: "var(--muted)" }}>
              {firebaseUser.email}
            </p>
            <button
              type="button"
              onClick={() => logoutFirebase()}
              className="mt-5 w-full rounded-xl px-4 py-2.5 text-xs font-bold uppercase text-white transition hover:opacity-90"
              style={{ background: "var(--maroon)" }}
            >
              Sign Out
            </button>
          </div>
        </div>
      </NewUiShell>
    );
  }

  const chess = match?.chess;
  const totals = chess ? computeChessTotals(chess.boards) : { team1Points: 0, team2Points: 0 };

  return (
    <NewUiShell hideFooter>
      <div className="w-full overflow-x-hidden pb-16">
      <main className="smjv-scorer-portal mx-auto w-full max-w-5xl space-y-4 px-3 pt-4 sm:space-y-5 sm:px-4 sm:pt-5">
        {/* Step 1: Select Match + Enter 6-Digit Code */}
        <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-[var(--ink)]">
              <KeyRound className="h-5 w-5 text-[var(--maroon)]" />
              1. Select Match &amp; Enter 6-Digit Code
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/sc-9f3a-7b2e-match-scorer-48kP6/sheets"
                target="_blank"
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink)]"
              >
                Print Physical Sheets <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              {unlockedCode && match && (
                <Link
                  href={buildMatchUrl(
                    match.division,
                    match.sport,
                    match.team1Name,
                    match.team2Name,
                    match.matchNo
                  )}
                  target="_blank"
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink)]"
                >
                  View Live Page <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>

          <form onSubmit={handleUnlockMatch} className="grid grid-cols-1 gap-3 md:grid-cols-[120px_170px_minmax(0,1fr)_160px_auto]">
            <select
              value={division}
              disabled={verifyingCode}
              onChange={(e) => {
                const nextDiv = e.target.value as DivisionScope;
                setDivision(nextDiv);
                const allowedSports: Array<
                  "CHESS" | "CARROM" | "TUG OF WAR" | "CRICKET" | "FOOTBALL" | "PICKLE BALL" | "THROW BALL" | "TABLE TENNIS" | "BADMINTON" | "VOLLEYBALL" | "KHO-KHO"
                > = nextDiv === "boys"
                  ? ["CHESS", "CARROM", "PICKLE BALL", "TABLE TENNIS", "BADMINTON", "CRICKET", "FOOTBALL", "VOLLEYBALL"]
                  : ["CHESS", "CARROM", "PICKLE BALL", "TABLE TENNIS", "BADMINTON", "CRICKET", "TUG OF WAR", "THROW BALL", "KHO-KHO"];
                const permitted = allowedSports.filter((sp) => canAccessSport(scorer, sp));
                if (!permitted.includes(sportType) && permitted[0]) {
                  setSportType(permitted[0]);
                }
                setMatchOptions([]);
                setSelectedSlug("");
                setUnlockedCode(null);
                setMatch(null);
              }}
              aria-label="Division"
              className="w-full min-w-0 rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-xs font-bold uppercase"
            >
              {canAccessDivision(scorer, "boys") && <option value="boys">Boys</option>}
              {canAccessDivision(scorer, "girls") && <option value="girls">Girls</option>}
            </select>

            <select
              value={sportType}
              disabled={verifyingCode}
              onChange={(e) => {
                setSportType(
                  e.target.value as
                    | "CHESS"
                    | "CARROM"
                    | "TUG OF WAR"
                    | "CRICKET"
                    | "FOOTBALL"
                    | "PICKLE BALL"
                    | "THROW BALL"
                    | "TABLE TENNIS"
                    | "BADMINTON"
                    | "VOLLEYBALL"
                    | "KHO-KHO"
                );
                setMatchOptions([]);
                setSelectedSlug("");
                setUnlockedCode(null);
                setMatch(null);
              }}
              aria-label="Sport"
              className="w-full min-w-0 rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-xs font-bold uppercase"
            >
              {canAccessSport(scorer, "CHESS") && <option value="CHESS">Chess</option>}
              {canAccessSport(scorer, "CARROM") && <option value="CARROM">Carrom</option>}
              {canAccessSport(scorer, "PICKLE BALL") && <option value="PICKLE BALL">Pickleball</option>}
              {canAccessSport(scorer, "TABLE TENNIS") && <option value="TABLE TENNIS">Table Tennis</option>}
              {canAccessSport(scorer, "BADMINTON") && <option value="BADMINTON">Badminton</option>}
              {canAccessSport(scorer, "CRICKET") && <option value="CRICKET">Cricket</option>}
              {division === "boys" && canAccessSport(scorer, "FOOTBALL") && (
                <option value="FOOTBALL">Football</option>
              )}
              {division === "boys" && canAccessSport(scorer, "VOLLEYBALL") && (
                <option value="VOLLEYBALL">Volleyball</option>
              )}
              {division === "girls" && canAccessSport(scorer, "TUG OF WAR") && (
                <option value="TUG OF WAR">Tug of War</option>
              )}
              {division === "girls" && canAccessSport(scorer, "THROW BALL") && (
                <option value="THROW BALL">Throwball</option>
              )}
              {division === "girls" && canAccessSport(scorer, "KHO-KHO") && (
                <option value="KHO-KHO">Kho-Kho</option>
              )}
            </select>

            <select
              value={selectedSlug}
              disabled={verifyingCode}
              onChange={(e) => {
                setSelectedSlug(e.target.value);
                setUnlockedCode(null);
                setMatch(null);
              }}
              className="w-full min-w-0 max-w-full truncate rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-xs font-semibold"
            >
              {matchOptions.map((opt) => (
                <option key={opt.matchSlug} value={opt.matchSlug}>
                  {opt.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ""))}
              placeholder="6-digit code"
              className="w-full min-w-0 rounded-xl border border-[var(--line)] bg-white px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-[0.25em] outline-none focus:border-[var(--maroon)]"
            />

            <button
              type="submit"
              disabled={verifyingCode || Boolean(unlockedCode)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2.5 font-display text-sm uppercase text-fest-ink shadow-sm md:w-auto"
            >
              <Lock className="h-4 w-4" />
              {verifyingCode ? "Checking..." : unlockedCode ? "Unlocked ✓" : "Unlock"}
            </button>
          </form>
        </section>

        {unlockedCode && match && sportType === "CARROM" && match.carrom && (
          <CarromScorerSection
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            saving={saving}
            setSaving={setSaving}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && sportType === "PICKLE BALL" && match.pickleball && (
          <PickleballScorerSection
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            saving={saving}
            setSaving={setSaving}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && sportType === "THROW BALL" && match.throwball && (
          <ThrowballScorerSection
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            saving={saving}
            setSaving={setSaving}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && (sportType === "TABLE TENNIS" || sportType === "BADMINTON") && (
          <RacketScorerSection
            sportKey={sportType}
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            saving={saving}
            setSaving={setSaving}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && sportType === "VOLLEYBALL" && match.volleyball && (
          <VolleyballScorerSection
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            saving={saving}
            setSaving={setSaving}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && sportType === "KHO-KHO" && match.khoKho && (
          <KhoKhoScorerSection
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            saving={saving}
            setSaving={setSaving}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && sportType === "FOOTBALL" && match.football && (
          <FootballScorerSection
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            saving={saving}
            setSaving={setSaving}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && sportType === "CRICKET" && (
          <CricketScorerSection
            key={match.matchKey}
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            scorerUid={firebaseUser?.uid ?? scorer.uid}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && sportType === "TUG OF WAR" && match.tugOfWar && (
          <TugOfWarScorerSection
            match={match}
            setMatch={setMatch}
            unlockedCode={unlockedCode}
            getToken={getToken}
            saving={saving}
            setSaving={setSaving}
            cameraOn={cameraOn}
            startCamera={startCamera}
            stopCamera={stopCamera}
            videoRef={videoRef}
            canvasRef={canvasRef}
            scanTargetTeam={scanTargetTeam}
            setScanTargetTeam={setScanTargetTeam}
            registerScanHandler={registerScanHandler}
          />
        )}

        {unlockedCode && match && sportType === "CHESS" && chess && (
          <>
            {/* Step 2: Scan Players' Passes (Verify Chess Registration) */}
            <section className="rounded-2xl border border-white/80 bg-white/90 p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg uppercase text-[var(--ink)]">
                    <QrCode className="h-5 w-5 text-[var(--maroon)]" />
                    2. Scan Whole Team Passes (Up to 5 per Team)
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    Scan all arriving players to verify <strong>CHESS</strong> registration, then pick the Playing 3 for Boards 1–3 below.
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
                      ? "border-[var(--maroon)] bg-amber-50 text-[var(--ink)]"
                      : "border-[var(--line)] bg-white text-[var(--muted)]"
                  }`}
                >
                  Scanning for: {match.team1Name} ({chess.team1VerifiedPlayers.length}/5)
                </button>
                <button
                  type="button"
                  onClick={() => setScanTargetTeam("team2")}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold ${
                    scanTargetTeam === "team2"
                      ? "border-[var(--maroon)] bg-amber-50 text-[var(--ink)]"
                      : "border-[var(--line)] bg-white text-[var(--muted)]"
                  }`}
                >
                  Scanning for: {match.team2Name} ({chess.team2VerifiedPlayers.length}/5)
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
                  if (!manualPassInput.trim()) return;
                  void previewAndConfirmScan(manualPassInput);
                  setManualPassInput("");
                }}
                className="mb-4 flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  value={manualPassInput}
                  onChange={(e) => setManualPassInput(e.target.value)}
                  placeholder="Enter Pass ID or GR Number..."
                  className="w-full min-w-0 flex-1 rounded-xl border border-[var(--line)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--maroon)]"
                />
                <button
                  type="submit"
                  disabled={scanningPlayer}
                  className="w-full shrink-0 rounded-xl bg-[var(--maroon)] px-4 py-2.5 font-display text-xs uppercase text-white sm:w-auto"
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
                  <div key={key} className="rounded-xl border border-[var(--line)] bg-slate-50 p-3">
                    <div className="mb-2 font-display text-xs uppercase text-[var(--ink)]">
                      {title} Verified Squad ({chess[key].length}/5)
                    </div>
                    {chess[key].length === 0 ? (
                      <p className="text-xs text-[var(--muted)]">No players scanned yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {chess[key].map((p, idx) => (
                          <div
                            key={`${p.name}-${idx}`}
                            className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs"
                          >
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              {p.name}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setMatch((prev) => {
                                  if (!prev?.chess) return prev;
                                  const nextMatch: MatchCenterRecord = {
                                    ...prev,
                                    chess: {
                                      ...prev.chess,
                                      [key]: prev.chess[key].filter((_, i) => i !== idx),
                                    },
                                  };
                                  void saveChessState(nextMatch);
                                  return nextMatch;
                                })
                              }
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Step 3: Match Status */}
            <section className="rounded-2xl border border-white/80 bg-white/90 p-5 shadow-sm">
              <div>
                <h2 className="mb-2 flex items-center gap-2 font-display text-lg uppercase text-[var(--ink)]">
                  <Trophy className="h-5 w-5 text-[var(--maroon)]" />
                  3. Match Status (Auto-saves)
                </h2>
                <div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["upcoming", "live", "completed"] as ChessMatchState[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          if (!match?.chess) return;
                          const nextMatch: MatchCenterRecord = {
                            ...match,
                            chess: { ...match.chess, matchState: st },
                          };
                          setMatch(nextMatch);
                          void saveChessState(nextMatch);
                        }}
                        className={`min-h-[42px] rounded-xl border px-2 py-2 font-mono text-xs font-bold uppercase transition ${
                          chess.matchState === st
                            ? st === "live"
                              ? "border-rose-500 bg-rose-600 text-white"
                              : st === "completed"
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : "border-[var(--maroon)] bg-amber-100 text-[var(--ink)]"
                            : "border-[var(--line)] bg-white text-[var(--muted)]"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Step 4: 3 Boards Toss & Win / Draw / Loss (Auto-saves on every tap) */}
            <section className="rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg uppercase text-[var(--ink)]">
                    4. Board Toss &amp; Live Scoring
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    Tap to update — saves live automatically ({match.team1Name}:{" "}
                    <strong>{totals.team1Points}</strong> vs {match.team2Name}:{" "}
                    <strong>{totals.team2Points}</strong>)
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700">
                  {saving ? "Syncing..." : "Auto-Sync Live ✓"}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {chess.boards.map((board, idx) => (
                  <div key={board.boardNo} className="rounded-2xl border border-[var(--line)] bg-white p-4 shadow-2xs">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-base uppercase text-[var(--ink)]">
                        Board {board.boardNo}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {board.result === "team1"
                          ? "1 – 0"
                          : board.result === "team2"
                            ? "0 – 1"
                            : board.result === "draw"
                              ? "½ – ½"
                              : "In Progress"}
                      </span>
                    </div>

                    {/* Per-Board 20-Min Timer */}
                    {(() => {
                      const boardRem = computeClockRemainingSec(board, nowMs, 1200);
                      const isBoardRunning = board.clockStatus === "running";
                      return (
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--cream)] px-3 py-2">
                          <span className="font-mono text-sm font-bold text-[var(--ink)] tabular-nums">
                            {formatClock(boardRem)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isBoardRunning ? (
                              <button
                                type="button"
                                onClick={() => handleBoardClockAction(idx, "pause")}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                <Pause className="h-3 w-3" /> Pause
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleBoardClockAction(idx, "start")}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                <Play className="h-3 w-3" /> Start
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleBoardClockAction(idx, "reset")}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-white px-2 py-1 text-[11px] font-bold text-[var(--ink)]"
                              title="Reset board clock to 20:00"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="mb-3 space-y-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div>
                        <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-[var(--muted)]">
                          {match.team1Name} Player
                        </label>
                        <select
                          value={board.team1Player?.name ?? ""}
                          onChange={(e) => {
                            const selected = chess.team1VerifiedPlayers.find(
                              (p) => p.name === e.target.value
                            );
                            const boards = chess.boards.map((b, i) =>
                              i === idx ? { ...b, team1Player: selected } : b
                            );
                            const nextMatch: MatchCenterRecord = {
                              ...match,
                              chess: { ...chess, boards },
                            };
                            setMatch(nextMatch);
                            void saveChessState(nextMatch);
                          }}
                          className="w-full rounded-lg border border-[var(--line)] bg-white px-2 py-2 text-xs font-semibold text-[var(--ink)]"
                        >
                          <option value="">-- Select scanned player --</option>
                          {chess.team1VerifiedPlayers.map((p, pIdx) => (
                            <option key={`${p.name}-${pIdx}`} value={p.name}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-[var(--muted)]">
                          {match.team2Name} Player
                        </label>
                        <select
                          value={board.team2Player?.name ?? ""}
                          onChange={(e) => {
                            const selected = chess.team2VerifiedPlayers.find(
                              (p) => p.name === e.target.value
                            );
                            const boards = chess.boards.map((b, i) =>
                              i === idx ? { ...b, team2Player: selected } : b
                            );
                            const nextMatch: MatchCenterRecord = {
                              ...match,
                              chess: { ...chess, boards },
                            };
                            setMatch(nextMatch);
                            void saveChessState(nextMatch);
                          }}
                          className="w-full rounded-lg border border-[var(--line)] bg-white px-2 py-2 text-xs font-semibold text-[var(--ink)]"
                        >
                          <option value="">-- Select scanned player --</option>
                          {chess.team2VerifiedPlayers.map((p, pIdx) => (
                            <option key={`${p.name}-${pIdx}`} value={p.name}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-[var(--muted)]">
                          Toss (White Pieces)
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { side: "team1" as ChessWhiteSide, label: `${match.team1Name.split(" ")[0]} White` },
                              { side: "team2" as ChessWhiteSide, label: `${match.team2Name.split(" ")[0]} White` },
                            ] as const
                          ).map(({ side, label }) => (
                            <button
                              key={side}
                              type="button"
                              onClick={() => {
                                const boards = chess.boards.map((b, i) =>
                                  i === idx ? { ...b, whiteSide: side } : b
                                );
                                const nextMatch: MatchCenterRecord = {
                                  ...match,
                                  chess: { ...chess, boards },
                                };
                                setMatch(nextMatch);
                                void saveChessState(nextMatch);
                              }}
                              className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-bold transition ${
                                board.whiteSide === side
                                  ? "border-[var(--maroon)] bg-[var(--maroon)] text-white"
                                  : "border-[var(--line)] bg-white text-[var(--muted)]"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-[var(--muted)]">
                          Board Result
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { val: "team1" as ChessBoardResult, label: `${match.team1Name.split(" ")[0]} +1` },
                              { val: "team2" as ChessBoardResult, label: `${match.team2Name.split(" ")[0]} +1` },
                              { val: "draw" as ChessBoardResult, label: "Draw +0.5" },
                              { val: "pending" as ChessBoardResult, label: "Playing" },
                            ] as const
                          ).map(({ val, label }) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => {
                                const boards = chess.boards.map((b, i) =>
                                  i === idx ? { ...b, result: val } : b
                                );
                                const nextMatch: MatchCenterRecord = {
                                  ...match,
                                  chess: { ...chess, boards },
                                };
                                setMatch(nextMatch);
                                void saveChessState(nextMatch);
                              }}
                              className={`min-h-[42px] rounded-xl border px-2 py-1.5 text-xs font-bold transition ${
                                board.result === val
                                  ? val === "draw"
                                    ? "border-amber-500 bg-amber-500 text-white"
                                    : val === "pending"
                                      ? "border-slate-700 bg-slate-700 text-white"
                                      : "border-emerald-600 bg-emerald-600 text-white"
                                  : "border-[var(--line)] bg-white text-[var(--ink)]"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
      </div>

      {/* Player Verification Confirmation Dialog */}
      <Dialog
        open={Boolean(pendingScan)}
        onOpenChange={(open) => {
          if (!open) setPendingScan(null);
        }}
      >
        <DialogContent className="w-[calc(100%-1.5rem)] max-w-md rounded-3xl border border-[var(--line)] bg-[var(--cream)] p-0 text-[var(--ink)] shadow-2xl overflow-hidden">
          <DialogHeader className="bg-[var(--maroon)] px-5 py-3.5 text-[var(--on-maroon)]">
            <DialogTitle className="font-display text-base uppercase tracking-wide">
              Verify Player Pass
            </DialogTitle>
            <DialogDescription className="text-xs text-white/80">
              Confirm player details before adding to{" "}
              {scanTargetTeam === "team1" ? match?.team1Name : match?.team2Name}.
            </DialogDescription>
          </DialogHeader>

          {pendingScan && (
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3.5 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5">
                {pendingScan.details.photoUrl ? (
                  <img
                    src={pendingScan.details.photoUrl}
                    alt={pendingScan.details.name}
                    className="h-20 w-20 shrink-0 rounded-2xl border-2 border-[var(--maroon)] object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--maroon)] bg-[var(--cream)] font-display text-2xl text-[var(--maroon)]">
                    {pendingScan.details.name.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-lg uppercase leading-tight text-[var(--ink)] break-words">
                    {pendingScan.details.name}
                  </h3>
                  <p className="mt-1 font-mono text-xs font-bold text-[var(--ink)]">
                    GR No: {pendingScan.details.grNo}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-[var(--muted)]">
                    Hostel Branch: {pendingScan.details.branch}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5">
                <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Registered Sports
                </p>
                {pendingScan.details.sports.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {pendingScan.details.sports.map((sp) => (
                      <span
                        key={sp}
                        className="rounded-full border border-[var(--line)] bg-[var(--cream)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--ink)]"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--muted)]">No sports selected</p>
                )}
              </div>

              {!pendingScan.registeredForSport && pendingScan.sportWarning && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{pendingScan.sportWarning}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingScan(null)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--card)] py-2.5 font-display text-xs uppercase tracking-wider text-[var(--ink)] transition hover:border-rose-400"
                >
                  <XCircle className="h-4 w-4 text-rose-600" />
                  <span>Reject</span>
                </button>

                <button
                  type="button"
                  disabled={!pendingScan.registeredForSport}
                  onClick={() => {
                    const code = pendingScan.rawCode;
                    setPendingScan(null);
                    if (
                      sportType !== "CHESS" &&
                      customScanHandlerRef.current
                    ) {
                      customScanHandlerRef.current(code);
                    } else {
                      void handleScanPlayer(code);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 font-display text-xs uppercase tracking-wider text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Accept</span>
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </NewUiShell>
  );
}
