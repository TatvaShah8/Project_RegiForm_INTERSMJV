"use client";

import * as React from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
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
} from "lucide-react";
import jsQR from "@/lib/jsqr";
import { auth } from "@/lib/firebase";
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
      if (!res.ok) {
        setScorer(null);
        setAccessError(
          data.error || "Your account is not listed in Scoring Coordinators."
        );
        return;
      }
      setScorer(data.scorer);
      if (!canAccessDivision(data.scorer, "boys") && canAccessDivision(data.scorer, "girls")) {
        setDivision("girls");
      }
    } catch {
      setScorer(null);
      setAccessError("Could not verify scoring access.");
    } finally {
      setCheckingAccess(false);
    }
  }, []);

  React.useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
      if (user) verifyScorerAccess(user);
      else {
        setScorer(null);
        setAccessError(null);
      }
    });
    return () => unsub();
  }, [verifyScorerAccess]);

  // Load Chess matches for selected division
  React.useEffect(() => {
    if (!scorer) return;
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
        setSelectedSlug(list[0]?.matchSlug ?? "");
        setUnlockedCode(null);
        setMatch(null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [division, scorer, sportType]);

  // Tick local clock while running
  React.useEffect(() => {
    if (match?.chess?.clockStatus !== "running") return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [match?.chess?.clockStatus]);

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
    if (!selectedSlug) return;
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

  // Camera QR loop
  React.useEffect(() => {
    if (!cameraOn) return;
    let rafId = 0;
    let active = true;
    const tick = () => {
      if (!active) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, canvas.width, canvas.height, {
            inversionAttempts: "dontInvert",
          });
          if (code?.data) {
            const now = Date.now();
            if (
              code.data !== lastScanRef.current.code ||
              now - lastScanRef.current.at > 3000
            ) {
              lastScanRef.current = { code: code.data, at: now };
              if (
                (sportType === "TUG OF WAR" ||
                  sportType === "CRICKET" ||
                  sportType === "CARROM" ||
                  sportType === "FOOTBALL" ||
                  sportType === "PICKLE BALL" ||
                  sportType === "THROW BALL" ||
                  sportType === "TABLE TENNIS" ||
                  sportType === "BADMINTON" ||
                  sportType === "VOLLEYBALL" ||
                  sportType === "KHO-KHO") &&
                customScanHandlerRef.current
              ) {
                customScanHandlerRef.current(code.data);
              } else {
                handleScanPlayer(code.data);
              }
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
  }, [cameraOn, handleScanPlayer, sportType]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch {
      toast({
        title: "CAMERA UNAVAILABLE",
        description: "Use the manual Pass ID / GR input below.",
        variant: "destructive",
      });
    }
  };

  const saveChessState = async (nextMatch?: MatchCenterRecord) => {
    const target = nextMatch ?? match;
    if (!target?.chess || !unlockedCode) return;
    setSaving(true);
    try {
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
      if (!res.ok) throw new Error(data.error || "Could not save chess score");
      setMatch(data.match);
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
      setSaving(false);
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

  if (authLoading || checkingAccess) {
    return (
      <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-fest-bg p-6">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-fest-orange border-t-transparent" />
        <p className="mt-3 font-mono text-xs uppercase tracking-widest text-fest-label">
          Verifying Scorer Access...
        </p>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-fest-bg p-4">
        <div className="w-full max-w-md rounded-3xl border border-white/80 bg-white/90 p-7 shadow-xl backdrop-blur-md">
          <div className="mb-5 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-fest-yellow to-fest-orange text-fest-ink shadow-md">
              <Trophy className="h-6 w-6" />
            </div>
            <h1 className="font-display text-3xl uppercase text-fest-deep">
              Match Scorer Portal
            </h1>
            <p className="mt-1 text-xs text-fest-label">
              Sign in with an authorized Scoring Coordinator account.
            </p>
          </div>
          {loginError && (
            <div className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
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
            className="mb-4 w-full rounded-xl border border-fest-border bg-white px-4 py-2.5 text-sm font-semibold text-fest-deep"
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
              className="w-full rounded-xl border border-fest-border px-3.5 py-2.5 text-sm outline-none focus:border-fest-orange"
            />
            <input
              type="password"
              required
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Password"
              className="w-full rounded-xl border border-fest-border px-3.5 py-2.5 text-sm outline-none focus:border-fest-orange"
            />
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2.5 font-display text-sm uppercase text-fest-ink"
            >
              {loginBusy ? "Signing In..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!scorer) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-fest-bg p-4">
        <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white/95 p-7 text-center shadow-xl">
          <Shield className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-3 font-display text-2xl uppercase text-fest-deep">
            Scoring Access Required
          </h1>
          <p className="mt-2 text-sm text-fest-label">{accessError}</p>
          <p className="mt-3 font-mono text-xs text-slate-600">
            {firebaseUser.email}
          </p>
          <button
            type="button"
            onClick={() => logoutFirebase()}
            className="mt-5 w-full rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold uppercase text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const chess = match?.chess;
  const totals = chess ? computeChessTotals(chess.boards) : { team1Points: 0, team2Points: 0 };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-fest-bg pb-16">
      <header className="sticky top-0 z-30 border-b border-white/75 bg-white/85 shadow-xs backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-3 py-2.5 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:px-4 sm:py-3">
          {/* Middle on mobile (Row 1) & Middle on desktop */}
          <Link
            href="/"
            title="SMJV Youth Festival 2026 - Go to Home"
            className="flex items-center justify-center gap-2 transition hover:opacity-90 active:scale-95 sm:order-2"
          >
            <img
              src="/logo.jpg"
              alt="SMJV Youth Festival 2026 Logo"
              className="h-7 w-7 shrink-0 rounded-full border border-fest-orange/30 object-cover shadow-xs sm:h-8 sm:w-8"
            />
            <span className="font-display text-sm uppercase tracking-wide text-fest-deep sm:text-base md:text-lg whitespace-nowrap">
              SMJV YOUTH FESTIVAL <span className="fest-gradient-text">2026</span>
            </span>
          </Link>

          {/* Left: Game Name (Row 2 left on mobile) */}
          <div className="flex w-full items-center justify-between gap-2 sm:order-1 sm:w-auto sm:justify-start">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="truncate rounded-full bg-amber-100 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800 sm:text-xs">
                {sportType === "TUG OF WAR"
                  ? "Tug of War Scorer"
                  : sportType === "CRICKET"
                    ? division === "boys"
                      ? "Boys Cricket Scorer"
                      : "Girls Cricket Scorer"
                    : sportType === "CARROM"
                      ? "Carrom Match Scorer"
                      : sportType === "FOOTBALL"
                        ? "Football Match Scorer"
                        : sportType === "PICKLE BALL"
                          ? "Pickleball S–D–S Scorer"
                          : sportType === "THROW BALL"
                            ? "Girls Throwball Scorer"
                            : sportType === "TABLE TENNIS"
                              ? "Table Tennis S–D–S Scorer"
                              : sportType === "BADMINTON"
                                ? "Badminton S–D–S Scorer"
                                : sportType === "VOLLEYBALL"
                                  ? "Boys Volleyball Scorer"
                                  : sportType === "KHO-KHO"
                                    ? "Girls Kho-Kho Scorer"
                                    : "Chess Match Scorer"}
              </span>
              {saving && (
                <span className="rounded-full bg-sky-100 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-700">
                  Syncing...
                </span>
              )}
            </div>

            {/* Mobile-only Profile + Sign Out on same row */}
            <div className="flex items-center gap-1.5 sm:hidden">
              <div className="flex items-center gap-1 rounded-full border border-fest-border bg-white px-2 py-1 shadow-2xs max-w-[130px]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-fest-deep font-mono text-[10px] font-bold text-fest-yellow">
                  {(scorer.name || scorer.email || "S").charAt(0).toUpperCase()}
                </span>
                <span className="truncate text-[11px] font-semibold text-fest-deep">
                  {scorer.name || scorer.email}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  logoutFirebase();
                }}
                title="Sign Out"
                className="inline-flex shrink-0 items-center rounded-full border border-rose-200 bg-rose-50 p-1.5 text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Desktop Right: Scorer Profile + Sign Out */}
          <div className="hidden items-center justify-end gap-1.5 sm:order-3 sm:flex min-w-0">
            <div className="flex items-center gap-1.5 rounded-full border border-fest-border bg-white px-2.5 py-1 shadow-2xs min-w-0 max-w-[200px]">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-fest-deep font-mono text-[10px] font-bold text-fest-yellow">
                {(scorer.name || scorer.email || "S").charAt(0).toUpperCase()}
              </span>
              <span className="truncate text-xs font-semibold text-fest-deep">
                {scorer.name || scorer.email}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                logoutFirebase();
              }}
              title="Sign Out"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-4 px-3 pt-4 sm:space-y-5 sm:px-4 sm:pt-5">
        {/* Step 1: Select Match + Enter 6-Digit Code */}
        <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
              <KeyRound className="h-5 w-5 text-fest-orange" />
              1. Select Match &amp; Enter 6-Digit Code
            </h2>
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
                className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-semibold text-fest-deep"
              >
                View Live Page <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          <form onSubmit={handleUnlockMatch} className="grid grid-cols-1 gap-3 md:grid-cols-[175px_minmax(0,1fr)_170px_auto]">
            <select
              value={`${division}:${sportType}`}
              onChange={(e) => {
                const [div, sp] = e.target.value.split(":") as [
                  DivisionScope,
                  "CHESS" | "CARROM" | "TUG OF WAR" | "CRICKET" | "FOOTBALL" | "PICKLE BALL" | "THROW BALL" | "TABLE TENNIS" | "BADMINTON" | "VOLLEYBALL" | "KHO-KHO",
                ];
                setDivision(div);
                setSportType(sp);
                setUnlockedCode(null);
                setMatch(null);
              }}
              className="w-full min-w-0 rounded-xl border border-fest-border bg-white px-3 py-2.5 text-xs font-bold uppercase"
            >
              {canAccessDivision(scorer, "boys") && canAccessSport(scorer, "CHESS") && (
                <option value="boys:CHESS">Boys Chess</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "CHESS") && (
                <option value="girls:CHESS">Girls Chess</option>
              )}
              {canAccessDivision(scorer, "boys") && canAccessSport(scorer, "CARROM") && (
                <option value="boys:CARROM">Boys Carrom</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "CARROM") && (
                <option value="girls:CARROM">Girls Carrom</option>
              )}
              {canAccessDivision(scorer, "boys") && canAccessSport(scorer, "PICKLE BALL") && (
                <option value="boys:PICKLE BALL">Boys Pickleball</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "PICKLE BALL") && (
                <option value="girls:PICKLE BALL">Girls Pickleball</option>
              )}
              {canAccessDivision(scorer, "boys") && canAccessSport(scorer, "TABLE TENNIS") && (
                <option value="boys:TABLE TENNIS">Boys Table Tennis</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "TABLE TENNIS") && (
                <option value="girls:TABLE TENNIS">Girls Table Tennis</option>
              )}
              {canAccessDivision(scorer, "boys") && canAccessSport(scorer, "BADMINTON") && (
                <option value="boys:BADMINTON">Boys Badminton</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "BADMINTON") && (
                <option value="girls:BADMINTON">Girls Badminton</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "TUG OF WAR") && (
                <option value="girls:TUG OF WAR">Girls Tug of War</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "THROW BALL") && (
                <option value="girls:THROW BALL">Girls Throwball</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "KHO-KHO") && (
                <option value="girls:KHO-KHO">Girls Kho-Kho</option>
              )}
              {canAccessDivision(scorer, "boys") && canAccessSport(scorer, "CRICKET") && (
                <option value="boys:CRICKET">Boys Cricket</option>
              )}
              {canAccessDivision(scorer, "boys") && canAccessSport(scorer, "FOOTBALL") && (
                <option value="boys:FOOTBALL">Boys Football</option>
              )}
              {canAccessDivision(scorer, "boys") && canAccessSport(scorer, "VOLLEYBALL") && (
                <option value="boys:VOLLEYBALL">Boys Volleyball</option>
              )}
              {canAccessDivision(scorer, "girls") && canAccessSport(scorer, "CRICKET") && (
                <option value="girls:CRICKET">Girls Cricket</option>
              )}
            </select>

            <select
              value={selectedSlug}
              onChange={(e) => {
                setSelectedSlug(e.target.value);
                setUnlockedCode(null);
                setMatch(null);
              }}
              className="w-full min-w-0 max-w-full truncate rounded-xl border border-fest-border bg-white px-3 py-2.5 text-xs font-semibold"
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
              className="w-full min-w-0 rounded-xl border border-fest-border bg-white px-3.5 py-2.5 text-center font-mono text-base font-bold tracking-[0.25em] outline-none focus:border-fest-orange"
            />

            <button
              type="submit"
              disabled={verifyingCode}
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
                  <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
                    <QrCode className="h-5 w-5 text-fest-orange" />
                    2. Scan Whole Team Passes (Up to 5 per Team)
                  </h2>
                  <p className="text-xs text-fest-label">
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
                  Scanning for: {match.team1Name} ({chess.team1VerifiedPlayers.length}/5)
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
                  handleScanPlayer(manualPassInput);
                  setManualPassInput("");
                }}
                className="mb-4 flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  value={manualPassInput}
                  onChange={(e) => setManualPassInput(e.target.value)}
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
                      {title} Verified Squad ({chess[key].length}/5)
                    </div>
                    {chess[key].length === 0 ? (
                      <p className="text-xs text-fest-label">No players scanned yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {chess[key].map((p, idx) => (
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

            {/* Step 3: 20-Minute Match Clock & Stream */}
            <section className="rounded-2xl border border-white/80 bg-white/90 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fest-deep">
                    <Timer className="h-5 w-5 text-fest-orange" />
                    3. 20-Minute Match Clock
                  </h2>
                  <p className="text-xs text-fest-label">
                    Start when players start their board clocks (10 min per player = 20 min match window).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xl bg-slate-900 px-4 py-2 font-mono text-xl font-bold text-amber-300">
                    {formatClock(getRemainingSec())}
                  </span>
                  {chess.clockStatus !== "running" ? (
                    <button
                      type="button"
                      onClick={() => handleClockAction("start")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Play className="h-3.5 w-3.5" /> Start Clock
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleClockAction("pause")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleClockAction("reset")}
                    className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-semibold text-fest-deep"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset 20:00
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                    Live Stream URL (Auto-saves)
                  </label>
                  <input
                    type="url"
                    value={match.streamUrl ?? ""}
                    onChange={(e) =>
                      setMatch((prev) =>
                        prev ? { ...prev, streamUrl: e.target.value } : prev
                      )
                    }
                    onBlur={() => saveChessState()}
                    placeholder="https://www.youtube.com/live/..."
                    className="w-full rounded-xl border border-fest-border px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                    Match Status (Auto-saves)
                  </label>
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
                                : "border-fest-orange bg-amber-100 text-fest-deep"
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

            {/* Step 4: 3 Boards Toss & Win / Draw / Loss (Auto-saves on every tap) */}
            <section className="rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg uppercase text-fest-deep">
                    4. Board Toss &amp; Live Scoring
                  </h2>
                  <p className="text-xs text-fest-label">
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
                  <div key={board.boardNo} className="rounded-2xl border border-fest-border bg-white p-4 shadow-2xs">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display text-base uppercase text-fest-deep">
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

                    <div className="mb-3 space-y-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                      <div>
                        <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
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
                          className="w-full rounded-lg border border-fest-border bg-white px-2 py-2 text-xs font-semibold text-fest-deep"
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
                        <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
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
                          className="w-full rounded-lg border border-fest-border bg-white px-2 py-2 text-xs font-semibold text-fest-deep"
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
                        <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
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
                                  ? "border-fest-deep bg-fest-deep text-fest-yellow"
                                  : "border-fest-border bg-white text-fest-label"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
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
                                  : "border-fest-border bg-white text-fest-deep"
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
  );
}
