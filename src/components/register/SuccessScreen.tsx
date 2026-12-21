"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { useRegister, selectAge } from "@/lib/store";
import { ROLE_META, fullName, BOYS_OUTDOOR_SPORTS, GIRLS_OUTDOOR_SPORTS, OUTDOOR_SPORTS, INDOOR_SPORTS, formatDob } from "@/lib/fest";
import { useToast } from "@/hooks/use-toast";
import { printPassCard } from "@/lib/print-pass";
import { logoutFirebase } from "@/lib/auth-service";
import { useFestQr, IdPass } from "./IdPass";
import { CTAButton } from "./ui-bits";
import { cn } from "@/lib/utils";

export function SuccessScreen() {
  const s = useRegister();
  const { toast } = useToast();
  const qr = useFestQr();
  const [passOpen, setPassOpen] = React.useState(false);
  const age = selectAge(s.dob);
  const sports = [...s.outdoor, ...s.indoor];
  const roleMeta = s.role ? ROLE_META[s.role] : null;

  const divisionLabel = s.gender
    ? s.gender.charAt(0) + s.gender.slice(1).toLowerCase()
    : s.role === "Daimond"
      ? "Daimond"
      : s.role === "cultural"
        ? "Cultural"
        : "—";

  const hasSelectedSports = s.role === "sports" && sports.length > 0;
  const formTypeLabel =
    s.role === "Daimond"
      ? s.designation
        ? `Diamond · ${s.designation}`
        : "Diamond"
      : s.role === "cultural"
        ? "Cultural"
        : s.role === "sports"
          ? "Sports Player"
          : roleMeta?.title ?? "Participant";

  const printPass = () => {
    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-theme") === "dark";
    printPassCard({
      name: fullName(s) || "SMJVIAN",
      grNo: s.grNo || "—",
      branch: s.branch || "Vadodara",
      bloodGroup: s.bloodGroup || "—",
      age: age ? `${age} yrs` : "—",
      gender: s.gender ? s.gender.charAt(0) + s.gender.slice(1).toLowerCase() : "—",
      dob: formatDob(s.dob),
      mobile: s.mobile || "—",
      email: s.email || "—",
      college: s.college || "—",
      course: s.course || "—",
      year: s.year || "—",
      role: s.role === "Daimond" ? "Daimond" : s.role === "cultural" ? "CULTURAL" : "PLAYER",
      division: divisionLabel,
      formType: formTypeLabel,
      theme: isDark ? "dark" : "light",
      isVerified: !!s.isVerified,
      sports: hasSelectedSports
        ? sports.map((name) => {
            const all = [...BOYS_OUTDOOR_SPORTS, ...GIRLS_OUTDOOR_SPORTS, ...INDOOR_SPORTS];
            const found = all.find((sp) => sp.name === name);
            return found ? `${found.emoji} ${found.name}` : name;
          })
        : [],
      kit:
        s.role === "Daimond"
          ? `${s.tshirt || "—"} / ${s.waist || "—"}`
          : s.role === "cultural"
            ? (s.tshirt || "—")
            : `${s.tshirt || "—"} / ${s.waist || "—"}`,
      jerseyNumber: s.role === "sports" ? s.jerseyNumber : undefined,
      photo: s.photo,
      qr,
    });
  };

  return (
    <section className="relative overflow-hidden">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-auto flex max-w-3xl flex-col items-center px-4 py-10 text-center"
      >
        {/* green check */}
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.15 }}
          className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-fest-green bg-fest-green/15"
        >
          <Check className="h-10 w-10 text-fest-mint" strokeWidth={3} />
        </motion.div>

        <p className="mt-6 font-mono text-xs font-bold tracking-[0.3em] text-fest-mint">
          OFFICIAL ACCREDITATION CONFIRMED
        </p>
        <h1 className="mt-3 font-display text-4xl uppercase leading-tight tracking-wide text-fest-white md:text-6xl">
          REGISTRATION{" "}
          <span className="fest-gradient-text">SUCCESSFUL!</span>
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-fest-label md:text-base">
          Welcome,{" "}
          <b className="text-fest-yellow">{fullName(s) || "SMJVian"}</b>! Your official digital
          tournament ID pass with scannable QR Code has been generated.
        </p>

        {/* login saved pill */}
        <div className="mt-6 max-w-md rounded-2xl border border-fest-yellow/40 bg-fest-yellow/10 px-5 py-3.5 text-sm text-fest-label shadow-sm backdrop-blur-md">
          <b className="text-fest-yellow">🍪 Login Saved in Browser:</b> You will remain
          automatically logged in on this device.
        </div>

        {/* mini ID card */}
        <div
          className="mt-8 w-full max-w-xl overflow-hidden rounded-[18px] border text-left shadow-[0_14px_34px_rgba(27,15,17,0.09)]"
          style={{
            borderColor: "var(--line)",
            background: "var(--card)",
            color: "var(--ink)",
          }}
        >
          <div
            className="flex items-center justify-between gap-3 px-5 py-3 text-white"
            style={{ background: "#901c20" }}
          >
            <span className="text-sm font-extrabold uppercase tracking-wide">
              SMJV YOUTH FESTIVAL 2026
            </span>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase text-white">
                {formTypeLabel}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wider uppercase",
                  s.isVerified ? "bg-emerald-500/25 text-emerald-100" : "bg-amber-400/25 text-amber-100"
                )}
              >
                {s.isVerified ? "✓ Verified" : "Pending"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4 p-5">
            {s.photo ? (
              <img
                src={s.photo}
                alt="Pass portrait"
                className="h-16 w-16 rounded-xl border object-cover"
                style={{ borderColor: "var(--line)" }}
              />
            ) : (
              <div
                className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed text-[9px] font-bold"
                style={{
                  borderColor: "var(--line)",
                  background: "var(--surface-warm)",
                  color: "var(--muted)",
                }}
              >
                PHOTO
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-extrabold" style={{ color: "var(--ink)" }}>
                {fullName(s) || "SMJVIAN"}
              </p>
              <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
                Age: {age ?? "—"} yrs · DOB: {formatDob(s.dob)} · GR:{" "}
                <span className="font-bold" style={{ color: "var(--ink)" }}>
                  {s.grNo || "—"}
                </span>{" "}
                · {s.branch || "—"}{" "}
                {s.role === "sports" && s.jerseyNumber ? `· Jersey #${s.jerseyNumber}` : ""}
              </p>
              <p className="mt-0.5 truncate text-xs font-bold" style={{ color: "var(--maroon)" }}>
                {hasSelectedSports ? sports.join(", ") : formTypeLabel}
              </p>
            </div>
            {qr && (
              <div className="rounded-xl border bg-white p-1.5" style={{ borderColor: "var(--line)" }}>
                <img src={qr} alt="Pass QR code" className="h-16 w-16" />
              </div>
            )}
          </div>
        </div>

        {/* actions */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPassOpen(true)}
            className="inline-flex h-11 items-center justify-center rounded-xl px-6 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition hover:opacity-90 active:scale-[0.98]"
            style={{ background: "var(--maroon)" }}
          >
            🖥 View Official ID Card
          </button>
          <button
            type="button"
            onClick={printPass}
            className="inline-flex h-11 items-center justify-center rounded-xl border px-5 text-xs font-bold uppercase tracking-wider transition hover:opacity-80 active:scale-[0.98]"
            style={{
              borderColor: "var(--line)",
              background: "var(--card)",
              color: "var(--ink)",
            }}
          >
            🖨 Print Pass
          </button>
          <button
            type="button"
            className="inline-flex h-11 items-center justify-center rounded-xl border px-5 text-xs font-bold uppercase tracking-wider transition hover:opacity-80 active:scale-[0.98]"
            style={{
              borderColor: "var(--maroon)",
              background: "transparent",
              color: "var(--maroon)",
            }}
            onClick={async () => {
              try {
                await logoutFirebase();
              } catch {}
              s.resetAll();
              window.location.href = "/register";
            }}
          >
            + Register Another Student
          </button>
          <button
            type="button"
            className="inline-flex h-11 items-center justify-center rounded-xl px-4 text-xs font-bold uppercase tracking-wider transition hover:underline"
            style={{ color: "var(--muted)" }}
            onClick={() =>
              toast({
                title: "🚀 DASHBOARD COMING SOON",
                description: "The participant dashboard arrives in the next phase. Stay tuned!",
              })
            }
          >
            Go to Dashboard →
          </button>
        </div>
      </motion.div>

      <IdPass
        open={passOpen}
        onOpenChange={setPassOpen}
        qr={qr}
        onLogout={async () => {
          setPassOpen(false);
          try {
            await logoutFirebase();
          } catch {}
          s.resetAll();
          window.location.href = "/";
        }}
      />
    </section>
  );
}
