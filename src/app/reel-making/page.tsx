"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, LogIn, ArrowRight, ShieldCheck } from "lucide-react";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { ReelMakingView } from "@/components/competition/ReelMakingView";
import { SectionErrorBoundary } from "@/components/common/ErrorBoundary";
import { StudentAuthModal } from "@/components/navigation/StudentAuthModal";
import { useRegister } from "@/lib/store";

export default function ReelMakingPage() {
  const s = useRegister();
  const [authOpen, setAuthOpen] = React.useState(false);

  const isHydrated = s._hasHydrated;
  const isLoggedIn = isHydrated && s.completed && !!s.firstName;

  return (
    <NewUiShell>
      <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 md:px-6">
        {!isHydrated ? (
          <div className="flex h-96 flex-col items-center justify-center gap-3 text-center">
            <div
              className="h-10 w-10 animate-spin rounded-full border-3 border-t-transparent"
              style={{ borderColor: "var(--maroon)", borderTopColor: "transparent" }}
            />
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>
              Verifying accreditation status...
            </p>
          </div>
        ) : !isLoggedIn ? (
          <SectionErrorBoundary name="Reel Making Protected Access">
            <div className="mx-auto mt-6 max-w-lg text-center md:mt-12">
              <div
                className="relative overflow-hidden rounded-[18px] border p-6 shadow-[0_14px_34px_rgba(27,15,17,0.09)] md:p-8"
                style={{
                  background: "var(--card)",
                  borderColor: "var(--line)",
                  color: "var(--ink)",
                }}
              >
                <div
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl text-white"
                  style={{ background: "var(--maroon)" }}
                >
                  <Lock className="h-8 w-8" />
                </div>

                <div
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest"
                  style={{
                    borderColor: "var(--line)",
                    background: "var(--surface-warm)",
                    color: "var(--maroon)",
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Registered Students Exclusive</span>
                </div>

                <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl" style={{ color: "var(--ink)" }}>
                  Reel Making Competition
                </h1>
                <p className="mt-2 text-xs leading-relaxed sm:text-sm" style={{ color: "var(--muted)" }}>
                  The official rules, evaluation criteria, and timeline for <strong>THE REEL ARENA – SMJV 2026</strong> are exclusively available to registered student athletes.
                </p>

                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAuthOpen(true)}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:opacity-90 active:scale-[0.98]"
                    style={{ background: "var(--maroon)" }}
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Log in to accredited account</span>
                  </button>

                  <Link
                    href="/register"
                    className="flex h-11 items-center justify-center gap-2 rounded-xl border px-5 text-xs font-bold uppercase tracking-wider transition hover:opacity-80 active:scale-[0.98]"
                    style={{
                      borderColor: "var(--line)",
                      background: "var(--surface-warm)",
                      color: "var(--ink)",
                    }}
                  >
                    <span>Register as a new student</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <Link
                    href="/fixtures"
                    className="mt-2 text-xs font-semibold underline underline-offset-4 transition hover:opacity-80"
                    style={{ color: "var(--maroon)" }}
                  >
                    Return to Tournament Fixtures
                  </Link>
                </div>
              </div>
            </div>

            <StudentAuthModal open={authOpen} onOpenChange={setAuthOpen} defaultTab="login" />
          </SectionErrorBoundary>
        ) : (
          <SectionErrorBoundary name="Reel Making Competition Content">
            <ReelMakingView />
          </SectionErrorBoundary>
        )}
      </div>
    </NewUiShell>
  );
}
