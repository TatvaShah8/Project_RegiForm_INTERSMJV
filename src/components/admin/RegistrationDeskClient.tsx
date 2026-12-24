"use client";

import * as React from "react";
import jsQR from "@/lib/jsqr";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  LogOut,
  PackageCheck,
  QrCode,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { loginWithEmailPassword, logoutFirebase, signInWithGoogle } from "@/lib/auth-service";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { useToast } from "@/hooks/use-toast";

interface DeskParticipant {
  id: string;
  passNo: string;
  grNo: string;
  name: string;
  branch: string;
  gender: string;
  role: string;
  bloodGroup: string;
  mobile: string;
  email: string;
  tshirt: string;
  waist: string;
  jerseyNumber: string;
  sports: string[];
  isVerified: boolean;
  deskCheckedIn: boolean;
  deskCheckedInAt: string | null;
  kitIssued: boolean;
  kitIssuedAt: string | null;
  photoUrl: string | null;
}

interface DeskLogRow {
  id: string;
  name: string;
  grNo: string;
  passNo: string;
  branch: string;
  gender: string;
  role: string;
  tshirt: string;
  waist: string;
  jerseyNumber: string;
  deskCheckedInAt: string | null;
  kitIssued: boolean;
}

export function RegistrationDeskClient() {
  const { toast } = useToast();

  const [authReady, setAuthReady] = React.useState(false);
  const [fbUser, setFbUser] = React.useState<FirebaseUser | null>(null);
  const [operator, setOperator] = React.useState<{ name: string; email: string } | null>(null);
  const [accessError, setAccessError] = React.useState<string | null>(null);
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [loggingIn, setLoggingIn] = React.useState(false);

  const [stats, setStats] = React.useState({ totalCompleted: 0, checkedIn: 0, kitIssued: 0 });
  const [logs, setLogs] = React.useState<DeskLogRow[]>([]);
  const [loadingLogs, setLoadingLogs] = React.useState(false);

  const [cameraOn, setCameraOn] = React.useState(false);
  const [manualPass, setManualPass] = React.useState("");
  const [lookingUp, setLookingUp] = React.useState(false);
  const [pending, setPending] = React.useState<DeskParticipant | null>(null);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const lastScanRef = React.useRef<{ value: string; time: number }>({ value: "", time: 0 });

  const getToken = React.useCallback(async () => {
    const u = auth?.currentUser;
    if (!u) throw new Error("Sign in required");
    return u.getIdToken();
  }, []);

  const fetchDeskState = React.useCallback(async () => {
    setLoadingLogs(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/registration/desk-scan", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setOperator(null);
        setAccessError(data.error || "Access denied.");
        return;
      }
      setAccessError(null);
      setOperator(data.operator);
      setStats(data.stats);
      setLogs(data.logs ?? []);
    } catch {
      setOperator(null);
      setAccessError("Could not verify Registration Desk access.");
    } finally {
      setLoadingLogs(false);
    }
  }, [getToken]);

  React.useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setAuthReady(true);
      if (u) {
        void fetchDeskState();
      } else {
        setOperator(null);
        setAccessError(null);
      }
    });
    return () => unsub();
  }, [fetchDeskState]);

  const stopCamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video?.srcObject) {
      (video.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const startCamera = React.useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "Camera unavailable",
        description: "Use HTTPS or enter Pass ID / GR Number manually.",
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
      setCameraOn(true);
    } catch {
      toast({
        title: "Camera permission denied",
        description: "Allow camera permission or enter Pass ID / GR Number manually.",
        variant: "destructive",
      });
    }
  }, [toast]);

  React.useEffect(() => {
    if (!cameraOn) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    if (video.srcObject !== stream) video.srcObject = stream;
    void video.play().catch(() => {});
  }, [cameraOn]);

  React.useEffect(() => () => stopCamera(), [stopCamera]);

  const lookupParticipant = React.useCallback(
    async (rawPass: string) => {
      const cleaned = rawPass.trim();
      if (!cleaned || lookingUp || pending) return;
      setLookingUp(true);
      try {
        const token = await getToken();
        const res = await fetch("/api/registration/desk-scan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ passId: cleaned, action: "preview" }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Participant not found");
        }
        setPending(data.participant as DeskParticipant);
      } catch (err) {
        toast({
          title: "Scan Failed",
          description: err instanceof Error ? err.message : "Could not read pass",
          variant: "destructive",
        });
      } finally {
        setLookingUp(false);
      }
    },
    [getToken, lookingUp, pending, toast]
  );

  // Continuous QR scan loop (stays open after each scan)
  React.useEffect(() => {
    if (!cameraOn) return;
    let raf = 0;
    const loop = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, img.width, img.height);
          if (code?.data && !pending) {
            const now = Date.now();
            if (
              code.data !== lastScanRef.current.value ||
              now - lastScanRef.current.time > 3000
            ) {
              lastScanRef.current = { value: code.data, time: now };
              void lookupParticipant(code.data);
            }
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [cameraOn, lookupParticipant, pending]);

  const confirmDeskAction = async (issueKit: boolean) => {
    if (!pending || lookingUp) return;
    setLookingUp(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/registration/desk-scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          passId: pending.passNo || pending.grNo,
          action: issueKit ? "kit" : "checkin",
          issueKit,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not update check-in");
      }
      toast({
        title: issueKit ? "Checked-In & Kit Issued ✓" : "Desk Check-In Complete ✓",
        description: `${pending.name} (${pending.branch})`,
      });
      setPending(null);
      void fetchDeskState();
    } catch (err) {
      toast({
        title: "Update Failed",
        description: err instanceof Error ? err.message : "Could not save",
        variant: "destructive",
      });
    } finally {
      setLookingUp(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const res = await loginWithEmailPassword(loginEmail.trim(), loginPassword);
      if (!res.ok) {
        toast({
          title: "Sign In Failed",
          description: res.error || "Invalid credentials",
          variant: "destructive",
        });
      }
    } finally {
      setLoggingIn(false);
    }
  };

  if (!authReady) {
    return (
      <NewUiShell hideFooter>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--maroon)]" />
        </div>
      </NewUiShell>
    );
  }

  if (!fbUser || !operator) {
    return (
      <NewUiShell hideFooter>
        <div className="flex min-h-[70vh] items-center justify-center px-4 py-10">
          <div
            className="w-full max-w-md rounded-2xl border p-6 shadow-lg"
            style={{ background: "var(--card)", borderColor: "var(--line)", color: "var(--ink)" }}
          >
            <div className="mb-4 flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-2xl text-white"
                style={{ background: "var(--maroon)" }}
              >
                <ClipboardCheck className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-lg uppercase">Registration Desk</h1>
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  Sign in with an authorized desk or admin account
                </p>
              </div>
            </div>

            {accessError && (
              <div className="mb-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                {accessError}
              </div>
            )}

            {!fbUser ? (
              <form onSubmit={handleLoginSubmit} className="space-y-3">
                <input
                  required
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Coordinator Email"
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                  style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                />
                <input
                  required
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border px-3 py-2 text-sm"
                  style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                />
                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                  style={{ background: "var(--maroon)" }}
                >
                  {loggingIn ? "Signing In..." : "Sign In"}
                </button>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="w-full rounded-xl border py-2.5 text-xs font-bold uppercase tracking-wider"
                  style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                >
                  Sign In with Google
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => void logoutFirebase()}
                className="w-full rounded-xl border py-2.5 text-xs font-bold uppercase"
                style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
              >
                Sign Out ({fbUser.email})
              </button>
            )}
          </div>
        </div>
      </NewUiShell>
    );
  }

  return (
    <NewUiShell hideFooter>
      <div className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 pb-16 pt-6">
        {/* Header Bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm"
          style={{ background: "var(--card)", borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
              style={{ background: "var(--maroon)" }}
            >
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg uppercase">Registration Desk Scanner</h1>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                {operator.name} · {operator.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchDeskState()}
              className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold"
              style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingLogs ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                void logoutFirebase();
              }}
              className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold"
              style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border p-3.5 text-center" style={{ background: "var(--card)", borderColor: "var(--line)" }}>
            <div className="font-mono text-[10px] font-bold uppercase" style={{ color: "var(--muted)" }}>
              Completed Regs
            </div>
            <div className="mt-1 font-display text-2xl font-black" style={{ color: "var(--ink)" }}>
              {stats.totalCompleted}
            </div>
          </div>
          <div className="rounded-2xl border p-3.5 text-center" style={{ background: "var(--card)", borderColor: "var(--line)" }}>
            <div className="font-mono text-[10px] font-bold uppercase" style={{ color: "var(--muted)" }}>
              Desk Checked-In
            </div>
            <div className="mt-1 font-display text-2xl font-black text-emerald-700">
              {stats.checkedIn}
            </div>
          </div>
          <div className="rounded-2xl border p-3.5 text-center" style={{ background: "var(--card)", borderColor: "var(--line)" }}>
            <div className="font-mono text-[10px] font-bold uppercase" style={{ color: "var(--muted)" }}>
              Kits Issued
            </div>
            <div className="mt-1 font-display text-2xl font-black" style={{ color: "var(--maroon)" }}>
              {stats.kitIssued}
            </div>
          </div>
        </div>

        {/* QR Scanner + Manual Lookup */}
        <section
          className="space-y-3 rounded-2xl border p-4 shadow-sm"
          style={{ background: "var(--card)", borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-base uppercase">
              <QrCode className="h-5 w-5 text-[var(--maroon)]" />
              Scan Participant Pass
            </h2>
            <button
              type="button"
              onClick={cameraOn ? stopCamera : () => void startCamera()}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold uppercase text-white"
              style={{ background: cameraOn ? "#334155" : "var(--maroon)" }}
            >
              {cameraOn ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
              {cameraOn ? "Stop Camera" : "Start Camera"}
            </button>
          </div>

          {cameraOn && (
            <div className="overflow-hidden rounded-xl border bg-black">
              <video ref={videoRef} className="max-h-72 w-full object-cover" playsInline muted />
              <canvas ref={canvasRef} className="hidden" />
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookupParticipant(manualPass);
              setManualPass("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualPass}
              onChange={(e) => setManualPass(e.target.value)}
              placeholder="Enter Pass ID, GR Number, or paste QR link..."
              className="flex-1 rounded-xl border px-3 py-2 text-sm"
              style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
            />
            <button
              type="submit"
              disabled={lookingUp || !manualPass.trim()}
              className="rounded-xl px-4 py-2 text-xs font-bold uppercase text-white disabled:opacity-50"
              style={{ background: "var(--maroon)" }}
            >
              {lookingUp ? "..." : "Lookup"}
            </button>
          </form>
        </section>

        {/* Scanned Participant Card */}
        {pending && (
          <section
            className="rounded-2xl border-2 p-5 shadow-lg"
            style={{ background: "#fff", borderColor: "var(--maroon)", color: "#1c1513" }}
          >
            <div className="flex flex-wrap items-start gap-4">
              {pending.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pending.photoUrl}
                  alt={pending.name}
                  className="h-24 w-24 rounded-2xl border object-cover"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl border bg-slate-100">
                  <User className="h-10 w-10 text-slate-400" />
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-extrabold">{pending.name}</h3>
                  {pending.deskCheckedIn && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Checked In
                    </span>
                  )}
                  {pending.kitIssued && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      <PackageCheck className="h-3 w-3" /> Kit Issued
                    </span>
                  )}
                </div>

                <p className="text-sm font-semibold text-slate-700">
                  {pending.branch} · {pending.gender} · Role:{" "}
                  <span className="uppercase text-[var(--maroon)]">{pending.role}</span>
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1 text-xs sm:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">GR Number</div>
                    <div className="font-mono font-bold">{pending.grNo}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">T-Shirt</div>
                    <div className="font-bold">{pending.tshirt}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">Pant / Waist</div>
                    <div className="font-bold">{pending.waist}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">Jersey No.</div>
                    <div className="font-bold">
                      {pending.jerseyNumber ? `#${pending.jerseyNumber}` : "—"}
                    </div>
                  </div>
                </div>

                {pending.sports.length > 0 && (
                  <p className="pt-1 text-xs text-slate-600">
                    <strong>Sports:</strong> {pending.sports.join(", ")}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={lookingUp}
                onClick={() => void confirmDeskAction(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold uppercase text-white"
              >
                <PackageCheck className="h-4 w-4" />
                Check-In &amp; Issue Kit
              </button>
              <button
                type="button"
                disabled={lookingUp}
                onClick={() => void confirmDeskAction(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold uppercase text-white"
                style={{ background: "var(--maroon)" }}
              >
                <ShieldCheck className="h-4 w-4" />
                Check-In Only
              </button>
              <button
                type="button"
                onClick={() => setPending(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold uppercase text-slate-700"
              >
                Dismiss
              </button>
            </div>
          </section>
        )}

        {/* Recent Desk Check-Ins */}
        <section
          className="rounded-2xl border p-4 shadow-sm"
          style={{ background: "var(--card)", borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <h2 className="mb-3 font-display text-base uppercase">
            Recent Desk Check-Ins ({logs.length})
          </h2>
          {logs.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              No participants checked in at the desk yet.
            </p>
          ) : (
            <div className="space-y-2">
              {logs.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-xs text-[#1c1513]"
                  style={{ borderColor: "var(--line)" }}
                >
                  <div>
                    <div className="font-bold">
                      {row.name} <span className="font-mono text-slate-500">({row.grNo})</span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {row.branch} · {row.gender} · Kit: {row.tshirt} / {row.waist}
                      {row.jerseyNumber ? ` (#${row.jerseyNumber})` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        row.kitIssued
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {row.kitIssued ? "Kit Issued ✓" : "Checked In ✓"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </NewUiShell>
  );
}
