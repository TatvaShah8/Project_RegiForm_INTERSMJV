"use client";

import { createFrameSampler } from "@/lib/scan-frame";
import * as React from "react";
import jsQR from "@/lib/jsqr";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  Bus,
  Building2,
  Camera,
  CameraOff,
  CheckCircle2,
  LogOut,
  QrCode,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { auth } from "@/lib/firebase";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import {
  loginWithEmailPassword,
  logoutFirebase,
  signInWithGoogle,
} from "@/lib/auth-service";
import { useToast } from "@/hooks/use-toast";
import {
  BUS_NUMBERS,
  TRANSPORT_ROUTES,
  type AccommodationAction,
  type LogisticsLogEntry,
  type LogisticsMode,
  type LogisticsRoleLevel,
  type LogisticsScanStudent,
  type TransportDirection,
} from "@/lib/logistics-types";

interface CoordinatorProfile {
  uid: string;
  email: string;
  name: string;
  level: LogisticsRoleLevel;
}

export function LogisticsDashboardClient() {
  const { toast } = useToast();
  const [fbUser, setFbUser] = React.useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = React.useState(false);
  const [coordinator, setCoordinator] = React.useState<CoordinatorProfile | null>(null);
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [emailInput, setEmailInput] = React.useState("");
  const [passwordInput, setPasswordInput] = React.useState("");
  const [loggingIn, setLoggingIn] = React.useState(false);

  // Mode & selections
  const [mode, setMode] = React.useState<LogisticsMode>("transportation");
  const [direction, setDirection] = React.useState<TransportDirection>("morning");
  const [route, setRoute] = React.useState<string>(TRANSPORT_ROUTES[0].label);
  const [busNumber, setBusNumber] = React.useState<number>(1);
  const [accommodationAction, setAccommodationAction] =
    React.useState<AccommodationAction>("checkin");

  // Scanner & results
  const [scannerActive, setScannerActive] = React.useState(false);
  const [cameraOn, setCameraOn] = React.useState(false);
  const [manualPass, setManualPass] = React.useState("");
  const [submittingScan, setSubmittingScan] = React.useState(false);
  const [lastStudent, setLastStudent] = React.useState<{
    student: LogisticsScanStudent;
    summary: string;
    scannedAt: string;
  } | null>(null);
  const [pendingCandidate, setPendingCandidate] = React.useState<{
    rawPass: string;
    student: LogisticsScanStudent;
    summary: string;
  } | null>(null);

  // Logs & Head filters
  const [logs, setLogs] = React.useState<LogisticsLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = React.useState(false);
  const [filterBus, setFilterBus] = React.useState<string>("all");

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const lastScanRef = React.useRef<{ value: string; time: number }>({ value: "", time: 0 });

  const filteredRoutes = React.useMemo(
    () => TRANSPORT_ROUTES.filter((r) => r.direction === direction),
    [direction]
  );

  React.useEffect(() => {
    const first = filteredRoutes[0];
    if (first && !filteredRoutes.some((r) => r.label === route)) {
      setRoute(first.label);
    }
  }, [filteredRoutes, route]);

  const getToken = React.useCallback(async () => {
    const u = auth?.currentUser;
    if (!u) throw new Error("Not signed in");
    return u.getIdToken();
  }, []);

  const fetchLogs = React.useCallback(async () => {
    if (!coordinator) return;
    setLoadingLogs(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({ mode });
      if (mode === "transportation" && filterBus !== "all") {
        params.set("busNumber", filterBus);
      }
      const res = await fetch(`/api/logistics/scan?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(Array.isArray(data.logs) ? data.logs : []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingLogs(false);
    }
  }, [coordinator, filterBus, getToken, mode]);

  React.useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthError(null);
      if (!user) {
        setCoordinator(null);
        setAuthReady(true);
        return;
      }
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/logistics/me", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok || !data.coordinator) {
          setCoordinator(null);
          setAuthError("Your account does not have Transportation & Accommodation access.");
        } else {
          setCoordinator(data.coordinator);
        }
      } catch {
        setAuthError("Could not verify coordinator access.");
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  React.useEffect(() => {
    if (coordinator) {
      void fetchLogs();
    }
  }, [coordinator, fetchLogs]);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video?.srcObject) {
      const tracks = (video.srcObject as MediaStream).getTracks();
      tracks.forEach((t) => t.stop());
      video.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const startCamera = React.useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "Camera unavailable",
        description: "Camera access requires HTTPS or localhost. Enter Pass/GR manually.",
        variant: "destructive",
      });
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      streamRef.current = stream;
      setScannerActive(true);
      setCameraOn(true);
    } catch {
      toast({
        title: "Camera permission denied",
        description: "Please allow camera access in browser settings or enter Pass/GR manually.",
        variant: "destructive",
      });
    }
  }, [toast]);

  React.useEffect(() => {
    if (!cameraOn || !scannerActive) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
    }
    void video.play().catch(() => {});
  }, [cameraOn, scannerActive]);

  React.useEffect(() => () => stopCamera(), [stopCamera]);

  const lookupCandidate = React.useCallback(
    async (rawPass: string) => {
      if (submittingScan || pendingCandidate || !rawPass.trim()) return;
      setSubmittingScan(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/logistics/scan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(
            mode === "transportation"
              ? {
                  passId: rawPass.trim(),
                  mode,
                  direction,
                  route,
                  busNumber,
                  previewOnly: true,
                }
              : {
                  passId: rawPass.trim(),
                  mode,
                  accommodationAction,
                  previewOnly: true,
                }
          ),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Could not verify pass");
        }
        const summary =
          mode === "transportation"
            ? `Bus ${busNumber} · ${route}`
            : `Accommodation · ${accommodationAction === "checkin" ? "Check-In" : "Check-Out"}`;
        setPendingCandidate({
          rawPass: rawPass.trim(),
          student: data.student,
          summary,
        });
      } catch (e) {
        toast({
          title: "Scan Failed",
          description: e instanceof Error ? e.message : "Invalid QR / Pass",
          variant: "destructive",
        });
      } finally {
        setSubmittingScan(false);
      }
    },
    [
      accommodationAction,
      busNumber,
      direction,
      getToken,
      mode,
      pendingCandidate,
      route,
      submittingScan,
      toast,
    ]
  );

  const confirmCandidate = React.useCallback(async () => {
    if (!pendingCandidate || submittingScan) return;
    setSubmittingScan(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/logistics/scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          mode === "transportation"
            ? {
                passId: pendingCandidate.rawPass,
                mode,
                direction,
                route,
                busNumber,
                previewOnly: false,
              }
            : {
                passId: pendingCandidate.rawPass,
                mode,
                accommodationAction,
                previewOnly: false,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not record attendance");
      }
      setLastStudent({
        student: data.student,
        summary: pendingCandidate.summary,
        scannedAt: data.log?.scannedAt || new Date().toISOString(),
      });
      toast({
        title: "Attendance Recorded ✓",
        description: `${data.student.name} (${pendingCandidate.summary})`,
      });
      setPendingCandidate(null);
      void fetchLogs();
    } catch (e) {
      toast({
        title: "Save Failed",
        description: e instanceof Error ? e.message : "Could not save attendance",
        variant: "destructive",
      });
    } finally {
      setSubmittingScan(false);
    }
  }, [
    accommodationAction,
    busNumber,
    direction,
    fetchLogs,
    getToken,
    mode,
    pendingCandidate,
    route,
    submittingScan,
    toast,
  ]);

  React.useEffect(() => {
    if (!cameraOn) return;
    let raf = 0;
    const sample = createFrameSampler();
    const scanLoop = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && sample(video, canvas)) {
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, img.width, img.height);
          if (code?.data) {
            const now = Date.now();
            if (
              !pendingCandidate &&
              (code.data !== lastScanRef.current.value ||
                now - lastScanRef.current.time > 3500)
            ) {
              lastScanRef.current = { value: code.data, time: now };
              void lookupCandidate(code.data);
            }
          }
        }
      }
      raf = requestAnimationFrame(scanLoop);
    };
    raf = requestAnimationFrame(scanLoop);
    return () => cancelAnimationFrame(raf);
  }, [cameraOn, lookupCandidate, pendingCandidate]);

  if (!authReady) {
    return (
      <NewUiShell hideFooter>
        <div className="flex min-h-[60vh] items-center justify-center">
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
            Loading portal...
          </p>
        </div>
      </NewUiShell>
    );
  }

  if (!fbUser || !coordinator) {
    return (
      <NewUiShell hideFooter>
        <div className="flex min-h-[70vh] items-center justify-center px-4 py-10">
          <div
            className="w-full max-w-md rounded-[18px] border p-6 shadow-[0_14px_34px_rgba(27,15,17,0.09)]"
            style={{ background: "var(--card)", borderColor: "var(--line)", color: "var(--ink)" }}
          >
            <div className="mb-4 flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-2xl text-white"
                style={{ background: "var(--maroon)" }}
              >
                <Bus className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
                  Transport &amp; Stay Portal
                </h1>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Heads &amp; Volunteers Sign In
                </p>
              </div>
            </div>

            {authError && (
              <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="button"
              disabled={loggingIn}
              onClick={async () => {
                setLoggingIn(true);
                try {
                  await signInWithGoogle();
                } finally {
                  setLoggingIn(false);
                }
              }}
              className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition hover:opacity-80"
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
                setLoggingIn(true);
                setAuthError(null);
                const res = await loginWithEmailPassword(emailInput, passwordInput);
                if (!res.ok) setAuthError(res.error || "Sign in failed");
                setLoggingIn(false);
              }}
              className="space-y-3"
            >
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Coordinator Email"
                required
                className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                style={{ borderColor: "var(--line)", background: "var(--surface-raised)", color: "var(--ink)" }}
              />
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Password"
                required
                className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                style={{ borderColor: "var(--line)", background: "var(--surface-raised)", color: "var(--ink)" }}
              />
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider !text-white transition hover:opacity-90"
                style={{ background: "var(--maroon)" }}
              >
                {loggingIn ? "Signing in..." : "Sign In"}
              </button>
            </form>

            {fbUser && (
              <button
                type="button"
                onClick={() => void logoutFirebase()}
                className="mt-3 w-full text-center text-xs underline"
                style={{ color: "var(--muted)" }}
              >
                Sign out ({fbUser.email})
              </button>
            )}
          </div>
        </div>
      </NewUiShell>
    );
  }

  return (
    <NewUiShell hideFooter>
      <div className="pb-16">
        {/* Portal Sub-Bar */}
        <div
          className="border-b px-4 py-3"
          style={{ borderColor: "var(--line)", background: "var(--card)" }}
        >
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                style={{ background: "var(--maroon)" }}
              >
                <Bus className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-base font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
                  Transport &amp; Accommodation
                </h1>
                <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                  {coordinator.name} ·{" "}
                  <span className="font-bold uppercase" style={{ color: "var(--maroon)" }}>
                    {coordinator.level === "head" ? "Head" : "Volunteer"}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                stopCamera();
                void logoutFirebase();
              }}
              className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:opacity-80"
              style={{
                borderColor: "var(--line)",
                background: "var(--surface-warm)",
                color: "var(--ink)",
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>

      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-6">
        {/* Step 1: Choose Transportation or Accommodation */}
        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setMode("transportation");
              setScannerActive(false);
              stopCamera();
            }}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
              mode === "transportation"
                ? "border-[var(--maroon)] bg-[var(--maroon)]/10 shadow-sm"
                : "border-[var(--line)] bg-white"
            }`}
          >
            <Bus className="h-6 w-6 text-[var(--maroon)]" />
            <div>
              <p className="font-display text-sm uppercase text-[var(--ink)]">
                Transportation
              </p>
              <p className="text-xs text-[var(--muted)]">Select Route &amp; Bus (1–12)</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("accommodation");
              setScannerActive(false);
              stopCamera();
            }}
            className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
              mode === "accommodation"
                ? "border-[var(--maroon)] bg-[var(--maroon)]/10 shadow-sm"
                : "border-[var(--line)] bg-white"
            }`}
          >
            <Building2 className="h-6 w-6 text-[var(--maroon)]" />
            <div>
              <p className="font-display text-sm uppercase text-[var(--ink)]">
                Accommodation
              </p>
              <p className="text-xs text-[var(--muted)]">Hostel Check-In / Check-Out</p>
            </div>
          </button>
        </section>

        {/* Step 2: Setup Route + Bus OR Accommodation Action */}
        <section className="rounded-2xl border border-[var(--line)] bg-white p-5 shadow-sm">
          {mode === "transportation" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDirection("morning")}
                  className={`rounded-xl px-3.5 py-2 font-mono text-xs font-bold uppercase ${
                    direction === "morning"
                      ? "bg-[var(--maroon)] !text-white"
                      : "border border-[var(--line)] bg-[var(--surface-warm)] text-[var(--ink)]"
                  }`}
                >
                  Morning (To Sama Sports Complex)
                </button>
                <button
                  type="button"
                  onClick={() => setDirection("evening")}
                  className={`rounded-xl px-3.5 py-2 font-mono text-xs font-bold uppercase ${
                    direction === "evening"
                      ? "bg-[var(--maroon)] !text-white"
                      : "border border-[var(--line)] bg-[var(--surface-warm)] text-[var(--ink)]"
                  }`}
                >
                  Evening (Return From Sama)
                </button>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[var(--muted)]">
                    Route Name
                  </label>
                  <select
                    value={route}
                    onChange={(e) => setRoute(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-xs font-semibold text-[var(--ink)]"
                  >
                    {filteredRoutes.map((r) => (
                      <option key={r.id} value={r.label}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-[var(--muted)]">
                    Bus Number (1–12)
                  </label>
                  <select
                    value={busNumber}
                    onChange={(e) => setBusNumber(Number(e.target.value))}
                    className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-xs font-semibold text-[var(--ink)]"
                  >
                    {BUS_NUMBERS.map((n) => (
                      <option key={n} value={n}>
                        Bus {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-xs font-bold uppercase text-[var(--muted)]">
                Accommodation Action:
              </span>
              <button
                type="button"
                onClick={() => setAccommodationAction("checkin")}
                className={`rounded-xl px-4 py-2 font-mono text-xs font-bold uppercase ${
                  accommodationAction === "checkin"
                    ? "bg-emerald-600 !text-white"
                    : "border border-[var(--line)] text-[var(--ink)]"
                }`}
              >
                Check-In
              </button>
              <button
                type="button"
                onClick={() => setAccommodationAction("checkout")}
                className={`rounded-xl px-4 py-2 font-mono text-xs font-bold uppercase ${
                  accommodationAction === "checkout"
                    ? "bg-[var(--maroon)] !text-white"
                    : "border border-[var(--line)] text-[var(--ink)]"
                }`}
              >
                Check-Out
              </button>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
            <p className="font-mono text-xs text-[var(--muted)]">
              Active:{" "}
              <span className="font-bold text-[var(--ink)]">
                {mode === "transportation"
                  ? `Bus ${busNumber} · ${route}`
                  : `Accommodation (${accommodationAction === "checkin" ? "Check-In" : "Check-Out"})`}
              </span>
            </p>
            <button
              type="button"
              onClick={() => {
                setScannerActive(true);
                void startCamera();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--maroon)] px-4 py-2.5 font-mono text-xs font-bold uppercase !text-white shadow-sm hover:opacity-95"
            >
              <QrCode className="h-4 w-4" />
              Start Scanning
            </button>
          </div>
        </section>

        {/* Step 3: QR Scanner & Last Scanned Student Card */}
        {(scannerActive || lastStudent) && (
          <section className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-[var(--line)] bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase text-[var(--ink)]">
                  QR Pass Scanner
                </span>
                <button
                  type="button"
                  onClick={cameraOn ? stopCamera : () => void startCamera()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                >
                  {cameraOn ? (
                    <>
                      <CameraOff className="h-3.5 w-3.5" /> Stop Camera
                    </>
                  ) : (
                    <>
                      <Camera className="h-3.5 w-3.5" /> Open Camera
                    </>
                  )}
                </button>
              </div>

              {cameraOn && (
                <div className="mb-3 overflow-hidden rounded-xl border border-[var(--line)] bg-black">
                  <video ref={videoRef} className="max-h-64 w-full object-cover" playsInline muted />
                  <canvas ref={canvasRef} className="hidden" />
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void lookupCandidate(manualPass);
                  setManualPass("");
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={manualPass}
                  onChange={(e) => setManualPass(e.target.value)}
                  placeholder="Or enter Pass No / GR No..."
                  className="flex-1 rounded-xl border border-[var(--line)] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={submittingScan || !manualPass.trim()}
                  className="rounded-xl bg-[var(--maroon)] px-4 py-2 font-mono text-xs font-bold !text-white disabled:opacity-50"
                >
                  {submittingScan ? "..." : "Record"}
                </button>
              </form>
            </div>

            {/* Verified Student Photo + Name Card */}
            <div className="rounded-2xl border border-[var(--line)] bg-white p-5 shadow-sm">
              <p className="mb-3 font-mono text-xs font-bold uppercase text-[var(--muted)]">
                Last Scanned Student
              </p>
              {lastStudent ? (
                <div className="flex items-center gap-4">
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-emerald-500 bg-slate-100">
                    {lastStudent.student.photoUrl ? (
                      <img
                        src={lastStudent.student.photoUrl}
                        alt={lastStudent.student.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-slate-400">
                        <UserIcon className="h-10 w-10" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Attendance Recorded
                    </span>
                    <h2 className="mt-1.5 font-display text-xl uppercase leading-tight text-[var(--ink)]">
                      {lastStudent.student.name}
                    </h2>
                    <p className="mt-1 text-xs font-semibold text-[var(--muted)]">
                      {lastStudent.student.branch || "SMJV"} · {lastStudent.student.gender} ·{" "}
                      {lastStudent.student.passNo}
                    </p>
                    <p className="mt-1 font-mono text-[11px] font-bold text-[var(--maroon)]">
                      {lastStudent.summary}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[var(--muted)]">
                  Scan a student QR pass to view their name &amp; photo and record attendance.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Step 4: Attendance Logs (Heads see all + filters; Volunteers see their own) */}
        <section className="rounded-2xl border border-[var(--line)] bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--maroon)]" />
              <h3 className="font-display text-sm uppercase text-[var(--ink)]">
                Today&apos;s {mode === "transportation" ? "Transport" : "Accommodation"} Attendance ({logs.length})
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {mode === "transportation" && (
                <select
                  value={filterBus}
                  onChange={(e) => setFilterBus(e.target.value)}
                  className="rounded-xl border border-[var(--line)] bg-white px-2.5 py-1 text-xs font-semibold"
                >
                  <option value="all">All Buses</option>
                  {BUS_NUMBERS.map((n) => (
                    <option key={n} value={String(n)}>
                      Bus {n}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => void fetchLogs()}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] px-2.5 py-1 text-xs font-semibold"
              >
                <RefreshCw className={`h-3 w-3 ${loadingLogs ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          {logs.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">No attendance recorded yet today.</p>
          ) : (
            <div className="divide-y divide-fest-border/60">
              {logs.map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3">
                    {log.photoUrl ? (
                      <img
                        src={log.photoUrl}
                        alt={log.studentName}
                        className="h-10 w-10 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                        <UserIcon className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold text-[var(--ink)]">{log.studentName}</p>
                      <p className="text-[11px] text-[var(--muted)]">
                        {log.branch} · {log.passId}
                        {log.mode === "transportation"
                          ? ` · Bus ${log.busNumber} · ${log.route}`
                          : ` · ${log.accommodationAction === "checkout" ? "Check-Out" : "Check-In"}`}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-[var(--muted)]">
                    {new Date(log.scannedAt).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Confirmation Dialog on QR Scan */}
      {pendingCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-[var(--line)] bg-white p-6 shadow-2xl">
            <p className="text-center font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Confirm Student Attendance
            </p>

            <div className="mt-4 flex flex-col items-center text-center">
              <div className="h-32 w-32 overflow-hidden rounded-2xl border-2 border-[var(--maroon)] bg-slate-100 shadow-md">
                {pendingCandidate.student.photoUrl ? (
                  <img
                    src={pendingCandidate.student.photoUrl}
                    alt={pendingCandidate.student.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                    <UserIcon className="h-14 w-14" />
                  </div>
                )}
              </div>

              <h2 className="mt-4 font-display text-2xl uppercase leading-tight text-[var(--ink)]">
                {pendingCandidate.student.name}
              </h2>
              <p className="mt-1 text-xs font-semibold text-[var(--muted)]">
                {pendingCandidate.student.branch || "SMJV"} ·{" "}
                {pendingCandidate.student.gender} ·{" "}
                {pendingCandidate.student.passNo}
              </p>
              <span className="mt-2 inline-block rounded-full bg-[var(--maroon)]/10 px-3 py-1 font-mono text-[11px] font-bold text-[var(--maroon)]">
                {pendingCandidate.summary}
              </span>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submittingScan}
                onClick={() => setPendingCandidate(null)}
                className="rounded-xl border border-rose-200 bg-rose-50 py-3 font-mono text-xs font-bold uppercase text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={submittingScan}
                onClick={() => void confirmCandidate()}
                className="rounded-xl bg-emerald-600 py-3 font-mono text-xs font-bold uppercase !text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                {submittingScan ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </NewUiShell>
  );
}
