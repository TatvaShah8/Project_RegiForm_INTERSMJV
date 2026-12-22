"use client";

import * as React from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Utensils,
  QrCode,
  ClipboardList,
  LogOut,
  RefreshCw,
  User as UserIcon,
  Plus,
  Trash2,
  Save,
  Shield,
  Search,
} from "lucide-react";
import jsQR from "@/lib/jsqr";
import { auth } from "@/lib/firebase";
import {
  signInWithGoogle,
  loginWithEmailPassword,
  logoutFirebase,
} from "@/lib/auth-service";
import { useToast } from "@/hooks/use-toast";
import {
  FOOD_DATES,
  MEAL_LABELS,
  type FoodMenuItem,
  type FoodRoleLevel,
  type FoodRosterEntry,
  type FoodScanLogEntry,
  type FoodScanResponse,
  type MealType,
} from "@/lib/food-types";

interface FoodSession {
  uid: string;
  email: string;
  name: string;
  level: FoodRoleLevel;
}

type FoodTab = "scanner" | "menu" | "logs";

function extractPassCandidateClient(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/\/pass\/([^/?#]+)/i);
  if (match?.[1]) return decodeURIComponent(match[1]).replace(/^#/, "").toLowerCase();
  return trimmed.replace(/^#/, "").toLowerCase();
}

export function FoodCoordinatorDashboard() {
  const { toast } = useToast();
  const [firebaseUser, setFirebaseUser] = React.useState<User | null>(null);
  const [authLoading, setAuthLoading] = React.useState(true);
  const [session, setSession] = React.useState<FoodSession | null>(null);
  const [accessError, setAccessError] = React.useState<string | null>(null);
  const [checkingAccess, setCheckingAccess] = React.useState(false);

  const [emailInput, setEmailInput] = React.useState("");
  const [passwordInput, setPasswordInput] = React.useState("");
  const [loginBusy, setLoginBusy] = React.useState(false);
  const [loginError, setLoginError] = React.useState<string | null>(null);

  const [activeTab, setActiveTab] = React.useState<FoodTab>("scanner");
  const [selectedDate, setSelectedDate] = React.useState<string>(FOOD_DATES[0].value);
  const [selectedMeal, setSelectedMeal] = React.useState<MealType>("breakfast");

  // Cached roster & scanned set for instant 0ms UI feedback
  const [rosterCount, setRosterCount] = React.useState(0);
  const [rosterByPass, setRosterByPass] = React.useState<Map<string, FoodRosterEntry>>(
    () => new Map()
  );
  const [rosterByGr, setRosterByGr] = React.useState<Map<string, FoodRosterEntry>>(
    () => new Map()
  );
  const [scannedSet, setScannedSet] = React.useState<Set<string>>(() => new Set());
  const [mealCounts, setMealCounts] = React.useState<Record<MealType, number>>({
    breakfast: 0,
    lunch: 0,
    dinner: 0,
  });
  const [loadingRoster, setLoadingRoster] = React.useState(false);

  // Scanner state
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const lastScanRef = React.useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const [cameraOn, setCameraOn] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [manualInput, setManualInput] = React.useState("");
  const [scanningBusy, setScanningBusy] = React.useState(false);
  const [lastResult, setLastResult] = React.useState<FoodScanResponse | null>(null);

  // Menu & Logs state
  const [menus, setMenus] = React.useState<Record<MealType, FoodMenuItem> | null>(null);
  const [menuDraftItems, setMenuDraftItems] = React.useState<string[]>([]);
  const [menuDraftTiming, setMenuDraftTiming] = React.useState("");
  const [menuDraftNote, setMenuDraftNote] = React.useState("");
  const [newDish, setNewDish] = React.useState("");
  const [savingMenu, setSavingMenu] = React.useState(false);
  const [logs, setLogs] = React.useState<FoodScanLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = React.useState(false);

  const getToken = React.useCallback(async () => {
    const current = auth?.currentUser;
    if (!current) throw new Error("Not signed in");
    return current.getIdToken();
  }, []);

  const verifyFoodAccess = React.useCallback(async (user: User) => {
    setCheckingAccess(true);
    setAccessError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/food/me", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setSession(null);
        setAccessError(
          data.error || "Your account does not have Food Coordinator access."
        );
        return;
      }
      setSession(data.session);
    } catch {
      setSession(null);
      setAccessError("Could not verify Food Coordinator access.");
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
      if (user) {
        verifyFoodAccess(user);
      } else {
        setSession(null);
        setAccessError(null);
      }
    });
    return () => unsub();
  }, [verifyFoodAccess]);

  const loadRoster = React.useCallback(
    async (forceRefresh = false) => {
      if (!session) return;
      setLoadingRoster(true);
      try {
        const token = await getToken();
        const res = await fetch(
          `/api/food/roster?date=${encodeURIComponent(selectedDate)}&meal=${selectedMeal}${forceRefresh ? "&refresh=1" : ""}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load roster");

        const entries: FoodRosterEntry[] = data.entries ?? [];
        const byPass = new Map<string, FoodRosterEntry>();
        const byGr = new Map<string, FoodRosterEntry>();
        for (const e of entries) {
          byPass.set(e.passId, e);
          if (e.grNo) byGr.set(e.grNo.toUpperCase(), e);
        }
        setRosterByPass(byPass);
        setRosterByGr(byGr);
        setRosterCount(entries.length);
        setScannedSet(new Set(data.scannedPassIds ?? []));
        if (data.mealCounts) setMealCounts(data.mealCounts);
      } catch (err) {
        toast({
          title: "ROSTER LOAD ERROR",
          description: err instanceof Error ? err.message : "Could not load roster",
          variant: "destructive",
        });
      } finally {
        setLoadingRoster(false);
      }
    },
    [getToken, selectedDate, selectedMeal, session, toast]
  );

  React.useEffect(() => {
    if (session) {
      loadRoster(false);
    }
  }, [session, selectedDate, selectedMeal, loadRoster]);

  const loadMenus = React.useCallback(async () => {
    if (!session) return;
    try {
      const token = await getToken();
      const res = await fetch(
        `/api/food/menu?date=${encodeURIComponent(selectedDate)}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.menus) {
        setMenus(data.menus);
        const current = data.menus[selectedMeal];
        if (current) {
          setMenuDraftItems(current.items ?? []);
          setMenuDraftTiming(current.timing ?? "");
          setMenuDraftNote(current.note ?? "");
        }
      }
    } catch {}
  }, [getToken, selectedDate, selectedMeal, session]);

  React.useEffect(() => {
    if (session && activeTab === "menu") {
      loadMenus();
    }
  }, [activeTab, loadMenus, session]);

  const loadLogs = React.useCallback(async () => {
    if (!session) return;
    setLoadingLogs(true);
    try {
      const token = await getToken();
      const res = await fetch(
        `/api/food/logs?date=${encodeURIComponent(selectedDate)}&meal=${selectedMeal}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok) {
        setLogs(data.logs ?? []);
        if (data.mealCounts) setMealCounts(data.mealCounts);
      }
    } catch {} finally {
      setLoadingLogs(false);
    }
  }, [getToken, selectedDate, selectedMeal, session]);

  React.useEffect(() => {
    if (session && activeTab === "logs") {
      loadLogs();
    }
  }, [activeTab, loadLogs, session]);

  // Process a scanned QR or manual pass ID
  const processScan = React.useCallback(
    async (rawCode: string) => {
      const cleaned = rawCode.trim();
      if (!cleaned || scanningBusy) return;

      const candidate = extractPassCandidateClient(cleaned);
      const localMatch =
        rosterByPass.get(candidate) || rosterByGr.get(cleaned.toUpperCase());

      // Instant 0ms local feedback while MongoDB records the plate!
      if (localMatch) {
        const alreadyLocal = scannedSet.has(localMatch.passId);
        setLastResult({
          outcome: alreadyLocal ? "already_scanned" : "granted",
          message: alreadyLocal
            ? `Already scanned for ${MEAL_LABELS[selectedMeal]} on ${selectedDate}.`
            : `Valid pass! Recording ${MEAL_LABELS[selectedMeal]} plate...`,
          participant: localMatch,
        });
      }

      setScanningBusy(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/food/scan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            passId: cleaned,
            date: selectedDate,
            meal: selectedMeal,
          }),
        });
        const data: FoodScanResponse = await res.json();
        setLastResult(data);
        if (data.mealCounts) setMealCounts(data.mealCounts);
        if (data.participant?.passId && (data.outcome === "granted" || data.outcome === "already_scanned")) {
          setScannedSet((prev) => {
            const next = new Set(prev);
            next.add(data.participant!.passId);
            return next;
          });
        }
      } catch {
        toast({
          title: "SCAN ERROR",
          description: "Network error while recording scan. Please retry.",
          variant: "destructive",
        });
      } finally {
        setScanningBusy(false);
      }
    },
    [
      getToken,
      rosterByGr,
      rosterByPass,
      scannedSet,
      scanningBusy,
      selectedDate,
      selectedMeal,
      toast,
    ]
  );

  // Camera lifecycle
  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  }, []);

  const startCamera = React.useCallback(async () => {
    setCameraError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access requires HTTPS or localhost. Use the manual Pass ID / GR box below."
      );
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
      setCameraError(
        "Camera access denied or unavailable. Use the manual Pass ID / GR box below."
      );
      setCameraOn(false);
    }
  }, []);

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

  React.useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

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
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imgData.data, canvas.width, canvas.height, {
            inversionAttempts: "dontInvert",
          });
          if (code?.data) {
            const now = Date.now();
            if (
              code.data !== lastScanRef.current.code ||
              now - lastScanRef.current.at > 3000
            ) {
              lastScanRef.current = { code: code.data, at: now };
              processScan(code.data);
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
  }, [cameraOn, processScan]);

  const handleSaveMenu = async () => {
    setSavingMenu(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/food/menu", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          date: selectedDate,
          meal: selectedMeal,
          items: menuDraftItems,
          timing: menuDraftTiming,
          note: menuDraftNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save menu");
      setMenus(data.menus);
      toast({
        title: "MENU SAVED",
        description: `${MEAL_LABELS[selectedMeal]} menu updated for ${selectedDate}.`,
      });
    } catch (err) {
      toast({
        title: "MENU SAVE FAILED",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setSavingMenu(false);
    }
  };

  if (authLoading || checkingAccess) {
    return (
      <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-fest-bg p-6">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-fest-orange border-t-transparent" />
        <p className="mt-3 font-mono text-xs uppercase tracking-widest text-fest-label">
          Verifying Food Coordinator Access...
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
              <Utensils className="h-6 w-6" />
            </div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-fest-orange">
              SMJV Youth Festival 2026
            </p>
            <h1 className="mt-1 font-display text-3xl uppercase tracking-wide text-fest-deep">
              Food Coordinator Portal
            </h1>
            <p className="mt-1 text-xs text-fest-label">
              Sign in with an authorized Main or Volunteer Food Coordinator account.
            </p>
          </div>

          {loginError && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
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
              if (!res.ok) setLoginError(res.error || "Google sign-in failed");
              setLoginBusy(false);
            }}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border border-fest-border bg-white px-4 py-2.5 text-sm font-semibold text-fest-deep shadow-xs hover:bg-slate-50"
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
              className="w-full rounded-xl border border-fest-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-fest-orange"
            />
            <input
              type="password"
              required
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Password"
              className="w-full rounded-xl border border-fest-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-fest-orange"
            />
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2.5 font-display text-sm uppercase tracking-wider text-fest-ink shadow-md"
            >
              {loginBusy ? "Signing In..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-fest-bg p-4">
        <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white/95 p-7 text-center shadow-xl">
          <Shield className="mx-auto h-10 w-10 text-rose-600" />
          <h1 className="mt-3 font-display text-2xl uppercase text-fest-deep">
            Food Access Not Granted
          </h1>
          <p className="mt-2 text-sm text-fest-label">{accessError}</p>
          <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
            {firebaseUser.email || firebaseUser.uid}
          </div>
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

  const isMain = session.level === "main";

  return (
    <div className="min-h-[100dvh] w-full bg-fest-bg pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-800">
                {isMain ? "Main Food Coordinator" : "Volunteer Scanner"}
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                {rosterCount} Passes Cached
              </span>
            </div>
            <h1 className="mt-0.5 font-display text-xl uppercase tracking-wide text-fest-deep">
              SMJV Food Counter
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadRoster(true)}
              title="Refresh cached passes"
              className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingRoster ? "animate-spin" : ""}`}
              />
              Sync
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                logoutFirebase();
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Out
            </button>
          </div>
        </div>

        {/* Date & Meal Bar */}
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5">
          <div className="flex gap-1.5">
            {FOOD_DATES.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => {
                  setSelectedDate(d.value);
                  setLastResult(null);
                }}
                className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                  selectedDate === d.value
                    ? "bg-[var(--maroon)] text-white"
                    : "border border-fest-border bg-white text-fest-label"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            {(["breakfast", "lunch", "dinner"] as MealType[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setSelectedMeal(m);
                  setLastResult(null);
                }}
                className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold uppercase transition ${
                  selectedMeal === m
                    ? "bg-fest-orange text-white shadow-xs"
                    : "border border-fest-border bg-white text-fest-label"
                }`}
              >
                {MEAL_LABELS[m]} ({mealCounts[m]})
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto flex max-w-4xl gap-2 px-4 pb-2.5">
          {[
            { id: "scanner" as const, label: "Scan Pass", icon: <QrCode className="h-4 w-4" /> },
            { id: "menu" as const, label: isMain ? "Edit Menu" : "View Menu", icon: <Utensils className="h-4 w-4" /> },
            { id: "logs" as const, label: "Plate Logs", icon: <ClipboardList className="h-4 w-4" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 font-display text-xs uppercase tracking-wider transition ${
                activeTab === t.id
                  ? "bg-gradient-to-r from-fest-yellow to-fest-orange text-fest-ink shadow-xs"
                  : "border border-fest-border bg-white text-fest-label"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-4">
        {/* SCANNER TAB */}
        {activeTab === "scanner" && (
          <div className="space-y-4">
            {/* Scan Result Banner (Big Photo + Valid / Duplicate / Invalid) */}
            {lastResult && (
              <div
                className={`rounded-2xl border-2 p-4 shadow-md ${
                  lastResult.outcome === "granted"
                    ? "border-emerald-500 bg-emerald-50"
                    : lastResult.outcome === "already_scanned"
                      ? "border-amber-500 bg-amber-50"
                      : "border-rose-500 bg-rose-50"
                }`}
              >
                <div className="flex items-start gap-4">
                  {lastResult.participant?.photoUrl ? (
                    <img
                      src={lastResult.participant.photoUrl}
                      alt={lastResult.participant.name}
                      className="h-24 w-24 shrink-0 rounded-2xl border-2 border-white object-cover shadow-md"
                    />
                  ) : (
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-slate-400 shadow-inner">
                      <UserIcon className="h-10 w-10" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {lastResult.outcome === "granted" ? (
                        <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                      ) : lastResult.outcome === "already_scanned" ? (
                        <AlertTriangle className="h-6 w-6 shrink-0 text-amber-600" />
                      ) : (
                        <XCircle className="h-6 w-6 shrink-0 text-rose-600" />
                      )}
                      <span
                        className={`font-display text-lg uppercase tracking-wide ${
                          lastResult.outcome === "granted"
                            ? "text-emerald-800"
                            : lastResult.outcome === "already_scanned"
                              ? "text-amber-900"
                              : "text-rose-800"
                        }`}
                      >
                        {lastResult.outcome === "granted"
                          ? "VALID · GIVE 1 PLATE"
                          : lastResult.outcome === "already_scanned"
                            ? "ALREADY SCANNED · NO PLATE"
                            : "INVALID PASS"}
                      </span>
                    </div>

                    {lastResult.participant && (
                      <div className="mt-1">
                        <div className="text-base font-bold text-fest-deep">
                          {lastResult.participant.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-1.5 text-xs font-semibold text-fest-label">
                          {lastResult.participant.branch && (
                            <span className="rounded bg-white px-2 py-0.5">
                              {lastResult.participant.branch}
                            </span>
                          )}
                          <span className="rounded bg-white px-2 py-0.5">
                            {lastResult.participant.category}
                          </span>
                          {lastResult.participant.grNo && (
                            <span className="rounded bg-white px-2 py-0.5 font-mono">
                              GR: {lastResult.participant.grNo}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <p className="mt-1.5 text-xs font-medium text-slate-700">
                      {lastResult.message}
                    </p>
                    {lastResult.existingLog?.scannedAt && (
                      <p className="mt-0.5 font-mono text-[11px] text-amber-900">
                        First scanned at{" "}
                        {new Date(lastResult.existingLog.scannedAt).toLocaleTimeString()}{" "}
                        by{" "}
                        {lastResult.existingLog.scannedByName ||
                          lastResult.existingLog.scannedBy}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Camera Box */}
            <div className="overflow-hidden rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-display text-base uppercase text-fest-deep">
                  QR Camera Scanner
                </span>
                {cameraOn ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <CameraOff className="h-3.5 w-3.5" /> Stop Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--maroon)] px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <Camera className="h-3.5 w-3.5" /> Start Camera
                  </button>
                )}
              </div>

              {cameraError && (
                <div className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {cameraError}
                </div>
              )}

              <div className="relative overflow-hidden rounded-xl bg-slate-900">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full object-cover ${cameraOn ? "max-h-72" : "hidden"}`}
                />
                <canvas ref={canvasRef} className="hidden" />
                {!cameraOn && (
                  <div className="flex h-44 flex-col items-center justify-center text-slate-400">
                    <QrCode className="h-10 w-10 opacity-70" />
                    <p className="mt-2 text-xs">
                      Tap <strong>Start Camera</strong> to scan student QR passes
                    </p>
                  </div>
                )}
              </div>

              {/* Manual Pass ID / GR Fallback */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!manualInput.trim()) return;
                  processScan(manualInput);
                  setManualInput("");
                }}
                className="mt-3 flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-fest-label" />
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Manual Pass ID or GR Number..."
                    className="w-full rounded-xl border border-fest-border bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-fest-orange"
                  />
                </div>
                <button
                  type="submit"
                  disabled={scanningBusy}
                  className="rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2 font-display text-xs uppercase tracking-wider text-fest-ink shadow-xs"
                >
                  Verify
                </button>
              </form>
            </div>
          </div>
        )}

        {/* MENU TAB */}
        {activeTab === "menu" && (
          <div className="rounded-2xl border border-white/80 bg-white/90 p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl uppercase text-fest-deep">
                  {MEAL_LABELS[selectedMeal]} Menu · {selectedDate}
                </h2>
                <p className="text-xs text-fest-label">
                  {isMain
                    ? "You are a Main Food Coordinator — you can add, edit, and publish menu items."
                    : "View-only mode. Only Main Food Coordinators can edit the menu."}
                </p>
              </div>
              {isMain && (
                <button
                  type="button"
                  disabled={savingMenu}
                  onClick={handleSaveMenu}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2 font-display text-xs uppercase tracking-wider text-fest-ink shadow-sm"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingMenu ? "Saving..." : "Save Menu"}
                </button>
              )}
            </div>

            {isMain ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                      Meal Timing
                    </label>
                    <input
                      type="text"
                      value={menuDraftTiming}
                      onChange={(e) => setMenuDraftTiming(e.target.value)}
                      placeholder="e.g. 7:30 AM – 9:30 AM"
                      className="w-full rounded-xl border border-fest-border px-3 py-2 text-sm outline-none focus:border-fest-orange"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                      Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={menuDraftNote}
                      onChange={(e) => setMenuDraftNote(e.target.value)}
                      placeholder="e.g. Jain counter at Counter 2"
                      className="w-full rounded-xl border border-fest-border px-3 py-2 text-sm outline-none focus:border-fest-orange"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[10px] font-bold uppercase text-fest-label">
                    Menu Items
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDish}
                      onChange={(e) => setNewDish(e.target.value)}
                      placeholder="Add dish (e.g. Poha, Tea, Sweet)"
                      className="flex-1 rounded-xl border border-fest-border px-3 py-2 text-sm outline-none focus:border-fest-orange"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newDish.trim()) return;
                        setMenuDraftItems((prev) => [...prev, newDish.trim()]);
                        setNewDish("");
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--maroon)] px-3.5 py-2 text-xs font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>

                  <div className="mt-3 space-y-2">
                    {menuDraftItems.map((item, idx) => (
                      <div
                        key={`${item}-${idx}`}
                        className="flex items-center justify-between rounded-xl border border-fest-border bg-white px-3.5 py-2"
                      >
                        <span className="text-sm font-medium text-fest-deep">
                          {item}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMenuDraftItems((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="text-rose-600 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {menus?.[selectedMeal]?.timing && (
                  <p className="font-mono text-xs font-bold text-fest-orange">
                    Timing: {menus[selectedMeal].timing}
                  </p>
                )}
                {menus?.[selectedMeal]?.items?.length ? (
                  <ul className="list-disc space-y-1 pl-5 text-sm text-fest-deep">
                    {menus[selectedMeal].items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-6 text-center text-sm text-fest-label">
                    Menu not published yet for this meal.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* LOGS TAB */}
        {activeTab === "logs" && (
          <div className="rounded-2xl border border-white/80 bg-white/90 p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl uppercase text-fest-deep">
                Recent Scans · {MEAL_LABELS[selectedMeal]} ({mealCounts[selectedMeal]})
              </h2>
              <button
                type="button"
                onClick={loadLogs}
                className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-semibold"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingLogs ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>

            {logs.length === 0 ? (
              <p className="py-8 text-center text-sm text-fest-label">
                No scans recorded yet for {MEAL_LABELS[selectedMeal]} on {selectedDate}.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {logs.map((l, idx) => (
                  <div
                    key={`${l.passId}-${idx}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {l.photoUrl ? (
                        <img
                          src={l.photoUrl}
                          alt={l.name}
                          className="h-10 w-10 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                          <UserIcon className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-fest-deep">
                          {l.name}
                        </div>
                        <div className="text-xs text-fest-label">
                          {l.branch} · {l.category}
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] text-fest-label">
                      <div>{new Date(l.scannedAt).toLocaleTimeString()}</div>
                      <div className="text-[10px]">
                        by {l.scannedByName || l.scannedBy}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
