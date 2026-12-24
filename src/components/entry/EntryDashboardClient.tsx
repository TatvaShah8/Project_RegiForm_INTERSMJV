"use client";

import * as React from "react";
import jsQR from "@/lib/jsqr";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  FlipHorizontal2,
  Loader2,
  LogOut,
  QrCode,
  RefreshCw,
  ShieldCheck,
  User,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { loginWithEmailPassword, logoutFirebase, signInWithGoogle } from "@/lib/auth-service";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface EntryParticipant {
  id: string;
  passNo: string;
  grNo: string;
  name: string;
  branch: string;
  gender: string;
  role: string;
  photoUrl: string | null;
}

interface EntryLogRow {
  id: string;
  date: string;
  gate: string;
  passId: string;
  passNo: string;
  grNo: string;
  name: string;
  branch: string;
  gender: string;
  role: string;
  photoUrl: string | null;
  scannedAt: string;
  scannedByName: string;
}

interface FlashResult {
  participant: EntryParticipant;
  gate: string;
  reEntry: boolean;
  scannedAt: string;
  source: "instant-cache" | "live-lookup";
  flashNonce: number;
}

const GATES = ["Main Gate", "Sports Ground", "Hostel Gate", "Auditorium"] as const;

function extractPassCandidateClient(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed);
      const parts = url.pathname.split("/").filter(Boolean);
      const passIdx = parts.findIndex((p) => p.toLowerCase() === "pass");
      if (passIdx !== -1 && parts[passIdx + 1]) {
        return decodeURIComponent(parts[passIdx + 1]).trim();
      }
    }
  } catch {
    // Fall through
  }
  return trimmed;
}

function playBeep(ok = true) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? "sine" : "triangle";
    osc.frequency.value = ok ? 920 : 320;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.075 : 0.16));
    setTimeout(() => void ctx.close().catch(() => {}), 250);
  } catch {
    // Ignore audio context restriction
  }
}

export function EntryDashboardClient() {
  const { toast } = useToast();

  const [authReady, setAuthReady] = React.useState(false);
  const [fbUser, setFbUser] = React.useState<FirebaseUser | null>(null);
  const [operator, setOperator] = React.useState<{ name: string; email: string } | null>(null);
  const [accessError, setAccessError] = React.useState<string | null>(null);
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [loggingIn, setLoggingIn] = React.useState(false);

  const [gate, setGate] = React.useState<string>("Main Gate");
  const [soundOn, setSoundOn] = React.useState(true);
  const [facingMode, setFacingMode] = React.useState<"environment" | "user">("environment");
  const [cameraOn, setCameraOn] = React.useState(false);
  const [manualInput, setManualInput] = React.useState("");

  const [rosterCount, setRosterCount] = React.useState(0);
  const [totalToday, setTotalToday] = React.useState(0);
  const [logs, setLogs] = React.useState<EntryLogRow[]>([]);
  const [loadingRoster, setLoadingRoster] = React.useState(false);
  const [flashResult, setFlashResult] = React.useState<FlashResult | null>(null);
  const [pendingConfirm, setPendingConfirm] = React.useState<{
    participant: EntryParticipant;
    gate: string;
    reEntry: boolean;
    source: "instant-cache" | "live-lookup";
  } | null>(null);
  const [confirming, setConfirming] = React.useState(false);
  const [scanError, setScanError] = React.useState<string | null>(null);
  const pendingConfirmRef = React.useRef(false);

  React.useEffect(() => {
    pendingConfirmRef.current = pendingConfirm !== null;
  }, [pendingConfirm]);

  const rosterIndexRef = React.useRef<Map<string, EntryParticipant>>(new Map());
  const enteredTodayRef = React.useRef<Set<string>>(new Set());
  const recentScanTimestampsRef = React.useRef<Map<string, number>>(new Map());
  const inFlightLookupRef = React.useRef<Set<string>>(new Set());

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const soundOnRef = React.useRef(soundOn);
  const gateRef = React.useRef(gate);

  React.useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  React.useEffect(() => {
    gateRef.current = gate;
  }, [gate]);

  const getToken = React.useCallback(async () => {
    const u = auth?.currentUser;
    if (!u) throw new Error("Sign in required");
    return u.getIdToken();
  }, []);

  const indexParticipant = React.useCallback((p: EntryParticipant) => {
    const map = rosterIndexRef.current;
    const keys = [
      p.id.trim().toLowerCase(),
      p.passNo.trim().toLowerCase(),
      p.passNo.replace(/^#/, "").trim().toLowerCase(),
      p.grNo !== "—" ? p.grNo.trim().toLowerCase() : "",
    ];
    for (const k of keys) {
      if (k) map.set(k, p);
    }
  }, []);

  const loadRosterAndLogs = React.useCallback(async () => {
    setLoadingRoster(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/entry/roster", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setAccessError(data.error || "You do not have Entry Gate access.");
          setOperator(null);
        }
        return;
      }
      setAccessError(null);
      setOperator(data.operator);
      setTotalToday(data.totalToday ?? 0);
      const loadedLogs: EntryLogRow[] = data.logs ?? [];
      setLogs(loadedLogs);

      const entered = new Set<string>();
      for (const l of loadedLogs) {
        if (l.passId) entered.add(l.passId);
      }
      enteredTodayRef.current = entered;

      if (Array.isArray(data.roster)) {
        rosterIndexRef.current.clear();
        for (const p of data.roster as EntryParticipant[]) {
          indexParticipant(p);
        }
        setRosterCount(data.roster.length);
      }
    } catch {
      toast({
        title: "Roster Load Error",
        description: "Could not refresh entry roster.",
        variant: "destructive",
      });
    } finally {
      setLoadingRoster(false);
    }
  }, [getToken, indexParticipant, toast]);

  React.useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setAuthReady(true);
      if (u) {
        void loadRosterAndLogs();
      } else {
        setOperator(null);
        setAccessError(null);
      }
    });
    return () => unsub();
  }, [loadRosterAndLogs]);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  React.useEffect(() => () => stopCamera(), [stopCamera]);

  const confirmPendingEntry = React.useCallback(async () => {
    if (!pendingConfirm) return;
    const { participant, gate: activeGate, reEntry, source } = pendingConfirm;
    setConfirming(true);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    enteredTodayRef.current.add(participant.id);
    setFlashResult({
      participant,
      gate: activeGate,
      reEntry,
      scannedAt: nowIso,
      source,
      flashNonce: nowMs,
    });
    setTotalToday((c) => c + 1);
    setLogs((prev) => [
      {
        id: `opt-${nowMs}-${participant.id}`,
        date: nowIso.slice(0, 10),
        gate: activeGate,
        passId: participant.id,
        passNo: participant.passNo,
        grNo: participant.grNo,
        name: participant.name,
        branch: participant.branch,
        gender: participant.gender,
        role: participant.role,
        photoUrl: participant.photoUrl,
        scannedAt: nowIso,
        scannedByName: operator?.name || "Gate",
      },
      ...prev.slice(0, 49),
    ]);
    setPendingConfirm(null);
    setConfirming(false);

    // Non-blocking background DB log
    void getToken()
      .then((token) =>
        fetch("/api/entry/scan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            passId: participant.id,
            gate: activeGate,
            participant,
          }),
          keepalive: true,
        })
      )
      .catch(() => {});
  }, [getToken, operator?.name, pendingConfirm]);

  const processScanFast = React.useCallback(
    async (rawValue: string, isManual = false) => {
      if (pendingConfirmRef.current) return;
      const candidate = extractPassCandidateClient(rawValue);
      if (!candidate) return;
      const lookupKey = candidate.replace(/^#/, "").trim().toLowerCase();
      if (!lookupKey) return;

      const nowMs = Date.now();
      if (!isManual) {
        const lastMs = recentScanTimestampsRef.current.get(lookupKey) ?? 0;
        if (nowMs - lastMs < 1500) return;
        recentScanTimestampsRef.current.set(lookupKey, nowMs);
        if (recentScanTimestampsRef.current.size > 400) {
          recentScanTimestampsRef.current.clear();
          recentScanTimestampsRef.current.set(lookupKey, nowMs);
        }
      }

      const activeGate = gateRef.current;
      const cached =
        rosterIndexRef.current.get(lookupKey) ??
        rosterIndexRef.current.get(`#${lookupKey}`);

      if (cached) {
        const isReEntry = enteredTodayRef.current.has(cached.id);
        setScanError(null);
        setPendingConfirm({
          participant: cached,
          gate: activeGate,
          reEntry: isReEntry,
          source: "instant-cache",
        });
        if (soundOnRef.current) playBeep(true);
        return;
      }

      // Fallback for newly registered passes not yet in cache
      if (inFlightLookupRef.current.has(lookupKey)) return;
      inFlightLookupRef.current.add(lookupKey);
      try {
        const token = await getToken();
        const res = await fetch(`/api/pass/${encodeURIComponent(candidate)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!res.ok) {
          setScanError("Pass or GR number not found.");
          if (soundOnRef.current) playBeep(false);
          return;
        }
        const data = await res.json();
        const pass = data.pass;
        if (!pass?.id) {
          setScanError("Pass not found.");
          if (soundOnRef.current) playBeep(false);
          return;
        }
        const p: EntryParticipant = {
          id: String(pass.id),
          passNo: String(pass.passNo || `#${pass.id}`),
          grNo: String(pass.grnumber || pass.grNo || "—"),
          name: String(pass.name || "SMJV Participant"),
          branch: String(pass.branch || "—"),
          gender: String(pass.gender || "—"),
          role: String(pass.role || "participant"),
          photoUrl: Array.isArray(pass.imageUrls) && pass.imageUrls[0] ? pass.imageUrls[0] : null,
        };
        indexParticipant(p);
        setScanError(null);
        setPendingConfirm({
          participant: p,
          gate: activeGate,
          reEntry: enteredTodayRef.current.has(p.id),
          source: "live-lookup",
        });
        if (soundOnRef.current) playBeep(true);
      } catch {
        setScanError("Scan failed. Check connection.");
        if (soundOnRef.current) playBeep(false);
      } finally {
        inFlightLookupRef.current.delete(lookupKey);
      }
    },
    [getToken, indexParticipant]
  );

  // Flash-speed continuous QR detection loop (BarcodeDetector + fast downscaled jsQR fallback)
  React.useEffect(() => {
    if (!cameraOn) return;
    let cancelled = false;
    let rafId = 0;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const BarcodeDetectorCtor =
          typeof window !== "undefined" && "BarcodeDetector" in window
            ? (window as unknown as {
                BarcodeDetector: new (opts: { formats: string[] }) => {
                  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
                };
              }).BarcodeDetector
            : null;
        const detector = BarcodeDetectorCtor
          ? new BarcodeDetectorCtor({ formats: ["qr_code"] })
          : null;

        let busy = false;
        const tick = async () => {
          if (cancelled) return;
          const video = videoRef.current;
          if (!busy && !pendingConfirmRef.current && video && video.readyState >= 2 && video.videoWidth > 0) {
            busy = true;
            try {
              let found: string | null = null;
              if (detector) {
                try {
                  const codes = await detector.detect(video);
                  if (codes.length > 0 && codes[0].rawValue) {
                    found = codes[0].rawValue;
                  }
                } catch {
                  // Fall through to jsQR
                }
              }

              if (!found) {
                const canvas = canvasRef.current;
                if (canvas) {
                  const targetW = Math.min(440, video.videoWidth);
                  const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
                  if (canvas.width !== targetW || canvas.height !== targetH) {
                    canvas.width = targetW;
                    canvas.height = targetH;
                  }
                  const ctx = canvas.getContext("2d", { willReadFrequently: true });
                  if (ctx) {
                    ctx.drawImage(video, 0, 0, targetW, targetH);
                    const imgData = ctx.getImageData(0, 0, targetW, targetH);
                    const qr = jsQR(imgData.data, targetW, targetH, {
                      inversionAttempts: "dontInvert",
                    });
                    if (qr?.data) found = qr.data;
                  }
                }
              }

              if (found) {
                void processScanFast(found, false);
              }
            } finally {
              busy = false;
            }
          }
          if (!cancelled) {
            rafId = requestAnimationFrame(() => void tick());
          }
        };

        rafId = requestAnimationFrame(() => void tick());
      } catch {
        toast({
          title: "Camera Error",
          description: "Could not open camera. Check browser permissions.",
          variant: "destructive",
        });
        setCameraOn(false);
      }
    }

    void start();
    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraOn, facingMode, processScanFast, toast]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      await loginWithEmailPassword(loginEmail, loginPassword);
    } catch (err) {
      toast({
        title: "Sign In Failed",
        description: err instanceof Error ? err.message : "Invalid credentials",
        variant: "destructive",
      });
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <NewUiShell>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#8e1f27]/20 bg-white/90 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8e1f27] text-white">
              <Zap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold uppercase tracking-wide text-[#2c1517]">
                Flash Entry Gate Dashboard
              </h1>
              <p className="text-xs text-slate-600">
                Instant QR entry verification — continuous camera, zero-wait name &amp; portrait display.
              </p>
            </div>
          </div>

          {operator && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
                {rosterCount} Passes Cached
              </span>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 border border-amber-200">
                {totalToday} Entries Today
              </span>
              <button
                type="button"
                onClick={() => void loadRosterAndLogs()}
                disabled={loadingRoster}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingRoster ? "animate-spin" : ""}`} />
                Sync
              </button>
              <button
                type="button"
                onClick={() => void logoutFirebase()}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800 hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>

        {!authReady ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-[#8e1f27]" />
          </div>
        ) : !fbUser ? (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 text-[#8e1f27]">
              <ShieldCheck className="h-5 w-5" />
              <h2 className="font-display text-lg font-bold uppercase">Operator Sign In</h2>
            </div>
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Coordinator Email"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#8e1f27]"
              />
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#8e1f27]"
              />
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full rounded-xl bg-[#8e1f27] py-2.5 text-sm font-bold uppercase text-white hover:bg-[#73181d] disabled:opacity-50"
              >
                {loggingIn ? "Signing In..." : "Sign In"}
              </button>
            </form>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="mt-3 w-full rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50"
            >
              Continue with Google
            </button>
          </div>
        ) : accessError ? (
          <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-900">
            <p className="font-bold">{accessError}</p>
            <p className="mt-1 text-xs">Signed in as {fbUser.email}</p>
            <button
              type="button"
              onClick={() => void logoutFirebase()}
              className="mt-4 rounded-xl bg-[#8e1f27] px-4 py-2 text-xs font-bold uppercase text-white"
            >
              Switch Account
            </button>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1.05fr_1fr]">
            {/* Left: Flash Camera & Gate Controls */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              {/* Gate Selector + Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {GATES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGate(g)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold uppercase transition ${
                        gate === g
                          ? "bg-[#8e1f27] text-white"
                          : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setSoundOn((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700"
                >
                  {soundOn ? <Volume2 className="h-3.5 w-3.5 text-emerald-600" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
                  {soundOn ? "Beep On" : "Muted"}
                </button>
              </div>

              {/* Camera Viewport */}
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-950">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${cameraOn ? "block" : "hidden"}`}
                />
                <canvas ref={canvasRef} className="hidden" />
                {!cameraOn && (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-300">
                    <QrCode className="h-12 w-12 text-amber-400" />
                    <p className="text-sm font-semibold">Camera is paused</p>
                    <button
                      type="button"
                      onClick={() => setCameraOn(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#8e1f27] px-5 py-2.5 text-sm font-bold uppercase text-white shadow hover:bg-[#73181d]"
                    >
                      <Camera className="h-4 w-4" />
                      Start Flash Scanner
                    </button>
                  </div>
                )}
                {cameraOn && (
                  <>
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="h-52 w-52 rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.3)]" />
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setFacingMode((m) => (m === "environment" ? "user" : "environment"))}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-black/75 px-3 py-2 text-xs font-bold text-white backdrop-blur"
                      >
                        <FlipHorizontal2 className="h-3.5 w-3.5" />
                        Flip Camera
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/90 px-3 py-2 text-xs font-bold text-white backdrop-blur"
                      >
                        <CameraOff className="h-3.5 w-3.5" />
                        Stop
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Manual / USB Barcode Scanner Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!manualInput.trim()) return;
                  void processScanFast(manualInput, true);
                  setManualInput("");
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="USB Scanner / Pass No / GR No..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#8e1f27]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#8e1f27] px-4 py-2 text-xs font-bold uppercase text-white hover:bg-[#73181d]"
                >
                  Scan
                </button>
              </form>
            </div>

            {/* Right: Instant Flash Result + Recent Entries */}
            <div className="space-y-4">
              {/* Flash Card */}
              <div
                key={flashResult?.flashNonce ?? "empty"}
                className={`rounded-2xl border-2 p-5 shadow-sm transition-all ${
                  scanError
                    ? "border-rose-400 bg-rose-50"
                    : flashResult
                      ? flashResult.reEntry
                        ? "border-amber-400 bg-amber-50/70"
                        : "border-emerald-500 bg-emerald-50/70"
                      : "border-slate-200 bg-white"
                }`}
              >
                {scanError ? (
                  <div className="py-8 text-center text-rose-900">
                    <p className="text-lg font-bold uppercase">Not Found</p>
                    <p className="mt-1 text-sm">{scanError}</p>
                  </div>
                ) : flashResult ? (
                  <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                    <div className="h-36 w-36 shrink-0 overflow-hidden rounded-2xl border-2 border-white bg-slate-200 shadow-md">
                      {flashResult.participant.photoUrl ? (
                        <img
                          src={flashResult.participant.photoUrl}
                          alt={flashResult.participant.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <User className="h-14 w-14" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 text-center sm:text-left">
                      <div className="mb-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                            flashResult.reEntry
                              ? "bg-amber-200 text-amber-950"
                              : "bg-emerald-600 text-white"
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {flashResult.reEntry ? "Re-Entry · Already Scanned" : "Entry Verified"}
                        </span>
                        <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-300">
                          {flashResult.gate}
                        </span>
                      </div>

                      <h2 className="font-display text-2xl font-extrabold leading-tight text-slate-950 break-words">
                        {flashResult.participant.name}
                      </h2>

                      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm font-semibold text-slate-700 sm:justify-start">
                        <span>{flashResult.participant.branch}</span>
                        <span>•</span>
                        <span className="capitalize">{flashResult.participant.gender}</span>
                        <span>•</span>
                        <span className="uppercase text-[#8e1f27]">{flashResult.participant.role}</span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 sm:justify-start">
                        <span className="rounded-lg bg-white/80 px-2 py-1 font-mono font-bold border border-slate-200">
                          Pass: {flashResult.participant.passNo}
                        </span>
                        <span className="rounded-lg bg-white/80 px-2 py-1 font-mono font-bold border border-slate-200">
                          GR: {flashResult.participant.grNo}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-10 text-center text-slate-500">
                    <Zap className="mx-auto mb-2 h-9 w-9 text-amber-500" />
                    <p className="text-sm font-bold text-slate-700">Ready for Flash Scanning</p>
                    <p className="mt-1 text-xs">
                      Point camera at any ID pass QR code to see their name &amp; photo instantly.
                    </p>
                  </div>
                )}
              </div>

              {/* Recent Scans Feed */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="mb-3 font-display text-sm font-bold uppercase text-slate-800">
                  Recent Entries ({logs.length})
                </h3>
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {logs.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">No entries scanned today yet.</p>
                  ) : (
                    logs.slice(0, 30).map((row) => (
                      <div
                        key={row.id}
                        className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2"
                      >
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-200">
                          {row.photoUrl ? (
                            <img src={row.photoUrl} alt={row.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                              <User className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-slate-900">{row.name}</p>
                          <p className="truncate text-[11px] text-slate-600">
                            {row.branch} · {row.passNo} · {row.gate}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-slate-500">
                          {new Date(row.scannedAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Instant Entry Confirmation Dialog */}
      <Dialog
        open={pendingConfirm !== null}
        onOpenChange={(open) => {
          if (!open) setPendingConfirm(null);
        }}
      >
        <DialogContent className="max-w-md rounded-2xl bg-white p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-lg uppercase text-[#2c1517]">
              Confirm Entry · {pendingConfirm?.gate}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600">
              Verify photo and name below before marking entry.
            </DialogDescription>
          </DialogHeader>

          {pendingConfirm && (
            <div className="mt-2 space-y-4">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="h-44 w-44 overflow-hidden rounded-2xl border-2 border-[#8e1f27]/20 bg-slate-100 shadow-md">
                  {pendingConfirm.participant.photoUrl ? (
                    <img
                      src={pendingConfirm.participant.photoUrl}
                      alt={pendingConfirm.participant.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-400">
                      <User className="h-16 w-16" />
                    </div>
                  )}
                </div>

                <div>
                  {pendingConfirm.reEntry && (
                    <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase text-amber-900">
                      Already Scanned Today (Re-Entry)
                    </span>
                  )}
                  <h3 className="font-display text-2xl font-extrabold text-slate-950">
                    {pendingConfirm.participant.name}
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-slate-700">
                    {pendingConfirm.participant.branch} ·{" "}
                    <span className="capitalize">{pendingConfirm.participant.gender}</span> ·{" "}
                    <span className="uppercase text-[#8e1f27]">{pendingConfirm.participant.role}</span>
                  </p>
                  <div className="mt-2 flex items-center justify-center gap-2 text-xs text-slate-600">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-bold">
                      Pass: {pendingConfirm.participant.passNo}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono font-bold">
                      GR: {pendingConfirm.participant.grNo}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  className="flex-1 rounded-xl border border-slate-300 bg-white py-3 text-sm font-bold uppercase text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  autoFocus
                  disabled={confirming}
                  onClick={() => void confirmPendingEntry()}
                  className="flex-[1.5] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-3 text-sm font-bold uppercase text-white shadow hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {confirming ? "Saving..." : "Confirm Entry"}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </NewUiShell>
  );
}
