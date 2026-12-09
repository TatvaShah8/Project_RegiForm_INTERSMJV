"use client";

import * as React from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  Shield,
  Users,
  Calendar,
  Trophy,
  LayoutDashboard,
  LogOut,
  ExternalLink,
  Lock,
  CheckCircle2,
  LifeBuoy,
  Database,
  Utensils,
} from "lucide-react";
import { auth } from "@/lib/firebase";
import {
  signInWithGoogle,
  loginWithEmailPassword,
  logoutFirebase,
} from "@/lib/auth-service";
import {
  ADMIN_PERMISSION_INFO,
  ADMIN_ROLE_PRESETS,
  hasAdminPermission,
  type AdminAccessProfile,
} from "@/lib/admin-access";
import { AccessControlPanel } from "@/components/admin/AccessControlPanel";
import { ScheduleManagerPanel } from "@/components/admin/ScheduleManagerPanel";
import { ScoringManagerPanel } from "@/components/admin/ScoringManagerPanel";
import { FoodAccessPanel } from "@/components/admin/FoodAccessPanel";

type DashboardTab = "overview" | "access" | "schedule" | "scoring" | "food";

export function BackendCommandDashboard() {
  const [firebaseUser, setFirebaseUser] = React.useState<User | null>(null);
  const [authLoading, setAuthLoading] = React.useState(true);
  const [access, setAccess] = React.useState<AdminAccessProfile | null>(null);
  const [accessError, setAccessError] = React.useState<string | null>(null);
  const [checkingAccess, setCheckingAccess] = React.useState(false);

  const [activeTab, setActiveTab] = React.useState<DashboardTab>("overview");
  const [emailInput, setEmailInput] = React.useState("");
  const [passwordInput, setPasswordInput] = React.useState("");
  const [loginBusy, setLoginBusy] = React.useState(false);
  const [loginError, setLoginError] = React.useState<string | null>(null);

  const getToken = React.useCallback(async () => {
    const current = auth?.currentUser;
    if (!current) throw new Error("Not signed in");
    return current.getIdToken();
  }, []);

  const verifyDashboardAccess = React.useCallback(async (user: User) => {
    setCheckingAccess(true);
    setAccessError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/me", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setAccess(null);
        setAccessError(
          data.error ||
            "Your account does not have Level 2 Command Dashboard access."
        );
        return;
      }
      setAccess(data.access);
    } catch {
      setAccess(null);
      setAccessError("Could not verify dashboard access. Please try again.");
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
        verifyDashboardAccess(user);
      } else {
        setAccess(null);
        setAccessError(null);
      }
    });
    return () => unsub();
  }, [verifyDashboardAccess]);

  const handleGoogleLogin = async () => {
    setLoginBusy(true);
    setLoginError(null);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setLoginError(res.error || "Google sign-in failed");
    }
    setLoginBusy(false);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    const res = await loginWithEmailPassword(emailInput, passwordInput);
    if (!res.ok) {
      setLoginError(res.error || "Email sign-in failed");
    }
    setLoginBusy(false);
  };

  const handleLogout = async () => {
    await logoutFirebase();
    setAccess(null);
    setAccessError(null);
    setActiveTab("overview");
  };

  if (authLoading || checkingAccess) {
    return (
      <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-fest-bg p-6">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-fest-orange border-t-transparent" />
        <p className="mt-3 font-mono text-xs uppercase tracking-widest text-fest-label">
          Verifying Command Access...
        </p>
      </div>
    );
  }

  // Not signed in
  if (!firebaseUser) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-fest-bg p-4">
        <div className="w-full max-w-md rounded-3xl border border-white/80 bg-white/90 p-7 shadow-xl backdrop-blur-md">
          <div className="mb-5 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-fest-yellow to-fest-orange text-fest-ink shadow-md">
              <Lock className="h-6 w-6" />
            </div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-fest-orange">
              SMJV Youth Festival 2026 · Level 2
            </p>
            <h1 className="mt-1 font-display text-3xl uppercase tracking-wide text-fest-deep">
              Command Dashboard
            </h1>
            <p className="mt-1 text-xs text-fest-label">
              Sign in with an authorized coordinator or super-admin account.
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
            onClick={handleGoogleLogin}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border border-fest-border bg-white px-4 py-2.5 text-sm font-semibold text-fest-deep shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            Continue with Google
          </button>

          <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-fest-label">
            <span className="h-px flex-1 bg-fest-border" />
            <span>or email</span>
            <span className="h-px flex-1 bg-fest-border" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-3">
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
              className="w-full rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2.5 font-display text-sm uppercase tracking-wider text-fest-ink shadow-md shadow-fest-orange/20 transition hover:brightness-105 disabled:opacity-60"
            >
              {loginBusy ? "Signing In..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Signed in, but no dashboard access
  if (!access) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-fest-bg p-4">
        <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white/95 p-7 text-center shadow-xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl uppercase tracking-wide text-fest-deep">
            Access Not Granted
          </h1>
          <p className="mt-2 text-sm text-fest-label">
            {accessError ||
              "Your account does not currently have active permissions for this dashboard."}
          </p>
          <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
            Signed in as: {firebaseUser.email || firebaseUser.uid}
          </div>
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => verifyDashboardAccess(firebaseUser)}
              className="flex-1 rounded-xl border border-fest-border bg-white px-4 py-2 text-xs font-bold uppercase text-fest-deep hover:bg-slate-50"
            >
              Retry Check
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-rose-700"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const canManageAccess = hasAdminPermission(access, "manage_access");
  const canEditSchedule = hasAdminPermission(access, "edit_schedule");
  const canManageScoring = hasAdminPermission(access, "manage_scoring");
  const canVerify = hasAdminPermission(access, "verify_registrations");
  const canSupport = hasAdminPermission(access, "manage_support");

  const tabs: { id: DashboardTab; label: string; icon: React.ReactNode; visible: boolean }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: <LayoutDashboard className="h-4 w-4" />,
      visible: true,
    },
    {
      id: "access",
      label: "Access Control",
      icon: <Users className="h-4 w-4" />,
      visible: canManageAccess,
    },
    {
      id: "schedule",
      label: "Schedule Manager",
      icon: <Calendar className="h-4 w-4" />,
      visible: canEditSchedule,
    },
    {
      id: "scoring",
      label: "Scoring Hub",
      icon: <Trophy className="h-4 w-4" />,
      visible: canManageScoring,
    },
    {
      id: "food",
      label: "Food Coordinators",
      icon: <Utensils className="h-4 w-4" />,
      visible: canManageAccess,
    },
  ];

  return (
    <div className="min-h-[100dvh] w-full bg-fest-bg pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 md:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Level 2 Command Center
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700">
                {access.isRoot
                  ? "Root Super Admin"
                  : ADMIN_ROLE_PRESETS[access.role]?.label ?? access.role}
              </span>
            </div>
            <h1 className="mt-1 font-display text-2xl uppercase tracking-wide text-fest-deep">
              SMJV Backend Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-medium text-fest-label sm:inline-block">
              {access.email}
            </span>
            <Link
              href="/schedule/boys"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-semibold text-fest-deep hover:bg-slate-50"
            >
              Live Schedule <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-3 md:px-6">
          {tabs
            .filter((t) => t.visible)
            .map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 font-display text-sm uppercase tracking-wider transition ${
                    active
                      ? "bg-gradient-to-r from-fest-yellow to-fest-orange text-fest-ink shadow-sm"
                      : "border border-fest-border bg-white text-fest-label hover:text-fest-deep"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 md:px-6">
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Active Permissions Card */}
            <div className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm backdrop-blur-md">
              <h2 className="font-display text-xl uppercase tracking-wide text-fest-deep">
                Your Active Permissions & Scope
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {access.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {ADMIN_PERMISSION_INFO[perm]?.label ?? perm}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-fest-label">
                <span>
                  <strong>Divisions:</strong>{" "}
                  {access.scope.genders.length
                    ? access.scope.genders.join(", ").toUpperCase()
                    : "All (Boys & Girls)"}
                </span>
                <span>·</span>
                <span>
                  <strong>Sports:</strong>{" "}
                  {access.scope.sports.length
                    ? access.scope.sports.join(", ")
                    : "All Sports"}
                </span>
              </div>
            </div>

            {/* Module Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {canManageAccess && (
                <button
                  type="button"
                  onClick={() => setActiveTab("access")}
                  className="rounded-2xl border border-white/80 bg-white/85 p-5 text-left shadow-sm transition hover:border-fest-orange/50 hover:shadow-md"
                >
                  <Users className="h-6 w-6 text-fest-orange" />
                  <h3 className="mt-3 font-display text-xl uppercase text-fest-deep">
                    Access Control
                  </h3>
                  <p className="mt-1 text-xs text-fest-label">
                    Grant role-based or custom sport/division permissions by email and revoke access anytime.
                  </p>
                </button>
              )}

              {canEditSchedule && (
                <button
                  type="button"
                  onClick={() => setActiveTab("schedule")}
                  className="rounded-2xl border border-white/80 bg-white/85 p-5 text-left shadow-sm transition hover:border-fest-orange/50 hover:shadow-md"
                >
                  <Calendar className="h-6 w-6 text-fest-orange" />
                  <h3 className="mt-3 font-display text-xl uppercase text-fest-deep">
                    Schedule Manager
                  </h3>
                  <p className="mt-1 text-xs text-fest-label">
                    Update match timings, pairings, venues, and live match statuses on the public website.
                  </p>
                </button>
              )}

              {canManageScoring && (
                <button
                  type="button"
                  onClick={() => setActiveTab("scoring")}
                  className="rounded-2xl border border-white/80 bg-white/85 p-5 text-left shadow-sm transition hover:border-fest-orange/50 hover:shadow-md"
                >
                  <Trophy className="h-6 w-6 text-fest-orange" />
                  <h3 className="mt-3 font-display text-xl uppercase text-fest-deep">
                    Scoring Hub (Next)
                  </h3>
                  <p className="mt-1 text-xs text-fest-label">
                    Role & sport scoping are ready. Live match scoring & points table will connect here next.
                  </p>
                </button>
              )}

              {canVerify && (
                <Link
                  href="/admin/verification"
                  className="rounded-2xl border border-white/80 bg-white/85 p-5 text-left shadow-sm transition hover:border-fest-orange/50 hover:shadow-md"
                >
                  <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                  <h3 className="mt-3 font-display text-xl uppercase text-fest-deep">
                    Verification Desk
                  </h3>
                  <p className="mt-1 text-xs text-fest-label">
                    Verify completed participant registrations and print passes.
                  </p>
                </Link>
              )}

              {canSupport && (
                <Link
                  href="/admin/support"
                  className="rounded-2xl border border-white/80 bg-white/85 p-5 text-left shadow-sm transition hover:border-fest-orange/50 hover:shadow-md"
                >
                  <LifeBuoy className="h-6 w-6 text-sky-600" />
                  <h3 className="mt-3 font-display text-xl uppercase text-fest-deep">
                    Support Tickets
                  </h3>
                  <p className="mt-1 text-xs text-fest-label">
                    Review and resolve participant helpdesk inquiries.
                  </p>
                </Link>
              )}

              <Link
                href="/db-7f4a-9c2e-hostel-vault-83b1-Kx9mP"
                className="rounded-2xl border border-white/80 bg-white/85 p-5 text-left shadow-sm transition hover:border-fest-orange/50 hover:shadow-md"
              >
                <Database className="h-6 w-6 text-amber-700" />
                <h3 className="mt-3 font-display text-xl uppercase text-fest-deep">
                  Hostel Database Vault
                </h3>
                <p className="mt-1 text-xs text-fest-label">
                  Open the synced Hostel GS participant roster (uses its own vault allowlist).
                </p>
              </Link>
            </div>
          </div>
        )}

        {activeTab === "access" && canManageAccess && (
          <AccessControlPanel getToken={getToken} currentAccess={access} />
        )}

        {activeTab === "schedule" && canEditSchedule && (
          <ScheduleManagerPanel getToken={getToken} currentAccess={access} />
        )}

        {activeTab === "scoring" && canManageScoring && (
          <ScoringManagerPanel getToken={getToken} currentAccess={access} />
        )}

        {activeTab === "food" && canManageAccess && (
          <FoodAccessPanel getToken={getToken} currentAccess={access} />
        )}
      </main>
    </div>
  );
}
