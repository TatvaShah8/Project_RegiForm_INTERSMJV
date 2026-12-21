"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { ShieldCheck, Lock, AlertCircle, LogIn, LogOut, Loader2, ArrowLeft } from "lucide-react";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { auth, googleProvider, isFirebaseConfigured } from "@/lib/firebase";
import { cn } from "@/lib/utils";

interface PassProfile {
  firstName?: string;
  middleName?: string;
  surname?: string;
  gender?: string;
  branch?: string;
  college?: string;
  course?: string;
  year?: string;
  role?: string;
  tshirt?: string;
  waist?: string;
  jerseyNumber?: string;
  outdoor?: string[];
  indoor?: string[];
  alsoParticipatesInCultural?: boolean;
  isVerified?: boolean;
  photo?: string | null;
  mobile?: string;
  email?: string;
  passNo?: string;
  grNo?: string;
}

interface PassApiResponse {
  valid: boolean;
  access?: "public" | "committee";
  status?: "verified" | "registered";
  staffDenied?: boolean;
  profile?: PassProfile;
  error?: string;
}

export default function PassVerificationPage() {
  const params = useParams<{ id: string }>();
  const passId = typeof params?.id === "string" ? params.id : "";

  const [user, setUser] = React.useState<User | null>(null);
  const [authReady, setAuthReady] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [authBusy, setAuthBusy] = React.useState(false);
  const [data, setData] = React.useState<PassApiResponse | null>(null);

  React.useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const fetchPass = React.useCallback(async () => {
    if (!passId) return;
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (user) {
        const token = await user.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(`/api/pass/${encodeURIComponent(passId)}`, {
        headers,
        cache: "no-store",
      });
      const json = (await res.json()) as PassApiResponse;
      setData(json);
    } catch {
      setData({ valid: false, error: "Could not verify pass right now." });
    } finally {
      setLoading(false);
    }
  }, [passId, user]);

  React.useEffect(() => {
    if (authReady) {
      void fetchPass();
    }
  }, [authReady, fetchPass]);

  const handleStaffLogin = async () => {
    if (!auth || !googleProvider || !isFirebaseConfigured) return;
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      // User closed popup or cancelled
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    setAuthBusy(true);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  };

  const profile = data?.profile;
  const fullName = profile
    ? [profile.firstName, profile.middleName, profile.surname].filter(Boolean).join(" ")
    : "";
  const sports = profile ? [...(profile.outdoor || []), ...(profile.indoor || [])] : [];

  return (
    <NewUiShell>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-10">
        <div
          className="w-full overflow-hidden rounded-[18px] border shadow-[0_14px_34px_rgba(27,15,17,0.09)]"
          style={{
            background: "var(--card)",
            borderColor: "var(--line)",
            color: "var(--ink)",
          }}
        >
          {/* Maroon Header */}
          <div
            className="flex items-center justify-between px-5 py-4 text-white"
            style={{ background: "var(--maroon)" }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/assets/inter-smjv-logo.jpg"
                alt="SMJV Youth Festival 2026"
                className="h-9 w-9 shrink-0 rounded-lg border border-white/25 object-cover"
              />
              <div className="min-w-0">
                <h1 className="truncate text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                  SMJV YOUTH FESTIVAL 2026
                </h1>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/80">
                  OFFICIAL PASS VERIFICATION · VADODARA
                </p>
              </div>
            </div>
            <ShieldCheck className="h-6 w-6 shrink-0 text-white/95" />
          </div>

          {/* Body */}
          <div className="p-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Loader2 className="h-8 w-8 animate-spin" style={{ color: "var(--maroon)" }} />
                <p className="mt-3 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Verifying Official Pass...
                </p>
              </div>
            ) : !data?.valid ? (
              <div className="flex flex-col items-center py-6 text-center">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl"
                  style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
                >
                  <AlertCircle className="h-7 w-7" />
                </div>
                <h2 className="mt-4 text-xl font-extrabold uppercase" style={{ color: "var(--ink)" }}>
                  Pass Not Found
                </h2>
                <p className="mt-2 max-w-sm text-sm" style={{ color: "var(--muted)" }}>
                  {data?.error || "This pass ID could not be verified."}
                </p>
              </div>
            ) : data.access === "committee" && profile ? (
              /* Authenticated Committee / Staff Full View */
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  {profile.photo ? (
                    <img
                      src={profile.photo}
                      alt={fullName}
                      className="h-24 w-20 shrink-0 rounded-xl border object-cover"
                      style={{ borderColor: "var(--line)" }}
                    />
                  ) : (
                    <div
                      className="flex h-24 w-20 shrink-0 items-center justify-center rounded-xl border text-2xl font-extrabold"
                      style={{
                        borderColor: "var(--line)",
                        background: "var(--surface-warm)",
                        color: "var(--ink)",
                      }}
                    >
                      {(profile.firstName?.[0] || "S") + (profile.surname?.[0] || "")}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                        style={
                          profile.isVerified
                            ? {
                                borderColor: "var(--success)",
                                background: "var(--success-soft)",
                                color: "var(--success)",
                              }
                            : {
                                borderColor: "var(--danger)",
                                background: "var(--danger-soft)",
                                color: "var(--danger)",
                              }
                        }
                      >
                        {profile.isVerified ? "✓ Verified" : "Unverified"}
                      </span>
                      {profile.branch && (
                        <span
                          className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase"
                          style={{
                            borderColor: "var(--line)",
                            background: "var(--surface-warm)",
                            color: "var(--ink)",
                          }}
                        >
                          {profile.branch}
                        </span>
                      )}
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase text-white"
                        style={{ background: "var(--maroon)" }}
                      >
                        {profile.role === "Daimond"
                          ? "Diamond"
                          : profile.role === "cultural"
                            ? "Cultural"
                            : "Player"}
                      </span>
                    </div>

                    <h2 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl" style={{ color: "var(--ink)" }}>
                      {fullName}
                    </h2>
                    <p className="text-xs font-medium" style={{ color: "var(--muted)" }}>
                      {profile.gender || "—"} · GR:{" "}
                      <b style={{ color: "var(--ink)" }}>{profile.grNo || "—"}</b>
                    </p>
                  </div>
                </div>

                <div
                  className="space-y-2 rounded-xl border p-3.5 text-xs"
                  style={{ borderColor: "var(--line)", background: "var(--surface-warm)" }}
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-bold uppercase" style={{ color: "var(--muted)" }}>
                      College / Course
                    </span>
                    <span className="text-right font-semibold" style={{ color: "var(--ink)" }}>
                      {profile.college || "—"} · {profile.course || "—"} ({profile.year || "—"})
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="font-bold uppercase" style={{ color: "var(--muted)" }}>
                      Contact
                    </span>
                    <span className="text-right font-medium" style={{ color: "var(--ink)" }}>
                      {profile.mobile ? `+91 ${profile.mobile}` : "—"} · {profile.email || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="font-bold uppercase" style={{ color: "var(--muted)" }}>
                      Kit / Jersey
                    </span>
                    <span className="text-right font-bold" style={{ color: "var(--ink)" }}>
                      {profile.role === "cultural"
                        ? profile.tshirt || "—"
                        : `${profile.tshirt || "—"} / ${profile.waist || "—"}${profile.jerseyNumber ? ` · #${profile.jerseyNumber}` : ""}`}
                    </span>
                  </div>
                </div>

                {sports.length > 0 && (
                  <div
                    className="rounded-xl border p-3.5"
                    style={{ borderColor: "var(--line)", background: "var(--surface-warm)" }}
                  >
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                      Registered Sports
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {sports.map((sp) => (
                        <span
                          key={sp}
                          className="rounded-full border px-2.5 py-1 text-[11px] font-bold"
                          style={{
                            borderColor: "var(--line)",
                            background: "var(--card)",
                            color: "var(--ink)",
                          }}
                        >
                          {sp}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  className="flex items-center justify-between border-t pt-3"
                  style={{ borderColor: "var(--line)" }}
                >
                  <span className="text-[11px] font-semibold" style={{ color: "var(--success)" }}>
                    ✓ Committee Access Unlocked
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={authBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:opacity-80"
                    style={{
                      borderColor: "var(--line)",
                      background: "var(--surface-warm)",
                      color: "var(--ink)",
                    }}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Public Privacy-Safe View (No personal details exposed) */
              <div className="flex flex-col items-center py-4 text-center">
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl border"
                  style={
                    data.status === "verified"
                      ? {
                          borderColor: "var(--success)",
                          background: "var(--success-soft)",
                          color: "var(--success)",
                        }
                      : {
                          borderColor: "var(--gold)",
                          background: "rgba(226, 179, 60, 0.16)",
                          color: "var(--maroon)",
                        }
                  }
                >
                  <ShieldCheck className="h-8 w-8" />
                </div>

                <span
                  className="mt-4 rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-widest"
                  style={
                    data.status === "verified"
                      ? {
                          borderColor: "var(--success)",
                          background: "var(--success-soft)",
                          color: "var(--success)",
                        }
                      : {
                          borderColor: "var(--gold)",
                          background: "rgba(226, 179, 60, 0.16)",
                          color: "var(--maroon)",
                        }
                  }
                >
                  {data.status === "verified" ? "Active · Verified Pass" : "Active · Registered Pass"}
                </span>

                <h2 className="mt-3 text-2xl font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
                  Official Festival Pass
                </h2>

                <div
                  className="mt-4 flex w-full items-start gap-2.5 rounded-xl border p-4 text-left text-xs"
                  style={{
                    borderColor: "var(--line)",
                    background: "var(--surface-warm)",
                    color: "var(--muted)",
                  }}
                >
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--maroon)" }} />
                  <p className="leading-relaxed">
                    Participant personal details are protected and hidden from public scanners.
                  </p>
                </div>

                {!user && (
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleStaffLogin}
                      disabled={authBusy}
                      className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
                      style={{ background: "var(--maroon)" }}
                    >
                      <LogIn className="h-4 w-4" />
                      <span>Committee / Staff Sign In</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 border-t pt-4 text-center" style={{ borderColor: "var(--line)" }}>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider hover:underline"
                style={{ color: "var(--maroon)" }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to SMJV Youth Festival 2026</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </NewUiShell>
  );
}
