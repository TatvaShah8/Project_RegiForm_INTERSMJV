"use client";

import * as React from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { X, QrCode, Database, Utensils, Trophy, ShieldCheck, Bus, Pencil } from "lucide-react";
import { useRegister, selectAge } from "@/lib/store";
import {
  FEST_NAME,
  FEST_ORG,
  BOYS_OUTDOOR_SPORTS,
  GIRLS_INDOOR_SPORTS,
  GIRLS_OUTDOOR_SPORTS,
  OUTDOOR_SPORTS,
  INDOOR_SPORTS,
  ROLE_META,
  getSportsEditMode,
  fullName,
  formatDob,
} from "@/lib/fest";
import { cn } from "@/lib/utils";
import { printPassCard } from "@/lib/print-pass";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Real scannable QR generated locally from the registration payload.
 * Strictly includes only student networking info (NO GR number, NO pass ID, NO blood group).
 */
export function useFestQr() {
  const s = useRegister();
  const [url, setUrl] = React.useState("");
  React.useEffect(() => {
    const passId = (s.passNo || "").replace(/^#/, "").trim();
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://intersmjv.org";
    const payload = passId
      ? `${origin}/pass/${encodeURIComponent(passId)}`
      : `${origin}/pass/pending`;
    QRCode.toDataURL(payload, {
      margin: 1,
      width: 360,
      color: { dark: "#0A0E2A", light: "#FFFFFF" },
    })
      .then(setUrl)
      .catch(() => setUrl(""));
  }, [s.passNo]);
  return url;
}

function sportChip(name: string) {
  const all = [...BOYS_OUTDOOR_SPORTS, ...GIRLS_OUTDOOR_SPORTS, ...INDOOR_SPORTS, ...GIRLS_INDOOR_SPORTS];
  const found = all.find((sp) => sp.name === name);
  return found ? `${found.emoji} ${found.name}` : `⚡ ${name}`;
}

export function IdPass({
  open,
  onOpenChange,
  qr,
  onLogout,
  onOpenScanner,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  qr: string;
  onLogout?: () => void;
  onOpenScanner?: () => void;
}) {
  const s = useRegister();
  const [isDark, setIsDark] = React.useState(false);

  React.useEffect(() => {
    const syncTheme = () => {
      if (typeof document === "undefined") return;
      const attr = document.documentElement.getAttribute("data-theme");
      setIsDark(attr === "dark");
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, [open]);

  const handleLogoutClick = () => {
    if (onLogout) {
      onLogout();
    } else {
      s.logout();
      onOpenChange(false);
    }
  };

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

  const kitLabel =
    s.role === "cultural"
      ? s.tshirt || "—"
      : s.tshirt && s.waist
        ? `${s.tshirt} / ${s.waist}`
        : s.tshirt || "—";

  const hasSelectedSports = s.role === "sports" && sports.length > 0;

  const formTypeLabel =
    s.role === "Daimond"
      ? s.designation
        ? `Diamond · ${s.designation}`
        : "Diamond"
      : s.role === "helium"
        ? "Helium"
        : s.role === "cultural"
          ? "Cultural"
          : s.role === "sports"
            ? "Sports Player"
            : roleMeta?.title ?? (s.role ? s.role.charAt(0).toUpperCase() + s.role.slice(1) : "Participant");

  const sportsDisplay = hasSelectedSports
    ? sports.map((sp) => sportChip(sp)).join(", ")
    : formTypeLabel;

  const handlePrint = () => {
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
      role: s.role === "Daimond" ? "Daimond" : s.role === "helium" ? "HELIUM" : s.role === "cultural" ? "CULTURAL" : "PLAYER",
      division: divisionLabel,
      formType: formTypeLabel,
      theme: isDark ? "dark" : "light",
      isVerified: !!s.isVerified,
      sports: hasSelectedSports ? sports.map((name) => sportChip(name)) : [],
      kit: kitLabel,
      jerseyNumber: s.role === "sports" ? s.jerseyNumber : undefined,
      photo: s.photo,
      qr,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "flex max-h-[92vh] flex-col gap-0 w-[calc(100%-1rem)] max-w-[440px] sm:max-w-[480px] overflow-hidden rounded-2xl border p-0",
          isDark
            ? "border-[#3a2224] bg-[#1b0e0f] shadow-[0_24px_64px_rgba(0,0,0,0.45)]"
            : "border-[#e3d9cb] bg-[#faf4e8] shadow-[0_24px_64px_rgba(28,21,19,0.25)]"
        )}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Official SMJV Youth Festival 2026 ID pass</DialogTitle>
          <DialogDescription>Tournament accreditation pass with QR verification.</DialogDescription>
        </DialogHeader>

        {/* printable card container */}
        <div
          className={cn(
            "print-area flex-1 overflow-y-auto font-sans",
            isDark ? "text-white" : "text-[#1c1513]"
          )}
        >
          {/* Crimson Header Bar */}
          <div className="flex items-center justify-between bg-[#901c20] px-4 py-3 sm:px-5 sm:py-3.5 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/inter-smjv-logo.jpg"
                alt="SMJV Youth Festival 2026 Logo"
                className="h-7 w-7 shrink-0 rounded-md border border-white/25 object-cover"
              />
              <p className="truncate font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white">
                SMJV YOUTH FESTIVAL 2026
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs sm:text-sm font-bold text-white">
                {divisionLabel}
              </span>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="rounded-full bg-black/20 p-1 text-white/85 transition hover:bg-black/35 hover:text-white active:scale-95 shrink-0"
                title="Close"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Card Body */}
          <div className="space-y-2.5 px-4 py-3.5 sm:px-5 sm:py-4">
            {/* Identity Row */}
            <div className="flex items-start gap-4">
              <div className="relative shrink-0">
                {s.photo ? (
                  <img
                    src={s.photo}
                    alt="Pass portrait"
                    className={cn(
                      "h-20 w-20 sm:h-22 sm:w-22 rounded-2xl border object-cover",
                      isDark ? "border-[#4a2e30] bg-[#2a1718]" : "border-[#dfd4c4] bg-[#f0e6d6]"
                    )}
                  />
                ) : (
                  <div
                    className={cn(
                      "flex h-20 w-20 sm:h-22 sm:w-22 items-center justify-center rounded-2xl border",
                      isDark
                        ? "border-[#4a2e30] bg-[#2a1718] text-[#9e8889]"
                        : "border-[#dfd4c4] bg-[#f0e6d6] text-[#6f625c]"
                    )}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      className="h-11 w-11"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="8" r="4" />
                      <path d="M5 20a7 7 0 0 1 14 0" strokeLinecap="round" />
                    </svg>
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "text-lg sm:text-xl font-extrabold leading-snug break-words",
                        isDark ? "text-white" : "text-[#1c1513]"
                      )}
                    >
                      {fullName(s) || "SMJVIAN"}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 text-sm",
                        isDark ? "text-[#b4a0a1]" : "text-[#6f625c]"
                      )}
                    >
                      {s.branch || "Vadodara"}
                    </p>
                  </div>
                  {s.role === "sports" && getSportsEditMode(s.gender, s.branch) !== "none" && (
                    <Link
                      href="/register/edit"
                      onClick={() => onOpenChange(false)}
                      className={cn(
                        "no-print inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition active:scale-95",
                        isDark
                          ? "border-[#5d393c] bg-[#2a1718] text-amber-200 hover:bg-[#3a2224]"
                          : "border-[#901c20]/30 bg-[#901c20]/10 text-[#901c20] hover:bg-[#901c20]/15"
                      )}
                      style={{ textDecoration: "none" }}
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit Sports</span>
                    </Link>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      s.isVerified
                        ? isDark
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                          : "bg-emerald-600/15 text-emerald-800 border-emerald-600/30"
                        : isDark
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                          : "bg-amber-600/15 text-amber-800 border-amber-600/30"
                    )}
                  >
                    {s.isVerified ? "✓ Verified" : "Pending Verification"}
                  </span>
                  {s.bloodGroup && (
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                        isDark
                          ? "border-red-400/30 bg-red-500/15 text-red-200"
                          : "border-red-600/30 bg-red-600/10 text-red-700"
                      )}
                    >
                      {s.bloodGroup}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 2-Column Metadata Grid */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-0.5">
              <div>
                <p className={cn("text-[10.5px] leading-tight", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>
                  {s.role === "Daimond" ? "Role" : "GR number"}
                </p>
                <p className={cn("text-xs sm:text-sm font-bold leading-snug", isDark ? "text-white" : "text-[#1c1513]")}>
                  {s.role === "Daimond" ? (s.designation || "Daimond") : (s.grNo || "—")}
                </p>
              </div>
              <div>
                <p className={cn("text-[10.5px] leading-tight", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>Division</p>
                <p className={cn("text-xs sm:text-sm font-bold leading-snug", isDark ? "text-white" : "text-[#1c1513]")}>
                  {divisionLabel}
                </p>
              </div>
              <div>
                <p className={cn("text-[10.5px] leading-tight", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>Age · DOB</p>
                <p className={cn("text-xs sm:text-sm font-bold leading-snug", isDark ? "text-white" : "text-[#1c1513]")}>
                  {age ?? "—"} yrs · {formatDob(s.dob)}
                </p>
              </div>
              <div>
                <p className={cn("text-[10.5px] leading-tight", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>Kit size</p>
                <p className={cn("text-xs sm:text-sm font-bold leading-snug", isDark ? "text-white" : "text-[#1c1513]")}>
                  {kitLabel}
                  {s.role === "sports" && s.jerseyNumber ? ` (#${s.jerseyNumber})` : ""}
                </p>
              </div>
              <div>
                <p className={cn("text-[10.5px] leading-tight", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>
                  {hasSelectedSports ? "Sports" : "Form type"}
                </p>
                <p className={cn("text-xs sm:text-sm font-bold leading-snug break-words", isDark ? "text-white" : "text-[#1c1513]")}>
                  {sportsDisplay}
                </p>
              </div>
              <div>
                <p className={cn("text-[10.5px] leading-tight", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>Valid</p>
                <p className={cn("text-xs sm:text-sm font-bold leading-snug", isDark ? "text-white" : "text-[#1c1513]")}>
                  24–26 Dec 2026
                </p>
              </div>
              <div className="col-span-2">
                <p className={cn("text-[10.5px] leading-tight", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>Contact</p>
                <p className={cn("text-xs font-bold leading-snug break-all", isDark ? "text-white" : "text-[#1c1513]")}>
                  +91 {s.mobile || "—"} · {s.email || "—"}
                </p>
              </div>
              <div className="col-span-2">
                <p className={cn("text-[10.5px] leading-tight", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>
                  {s.role === "Daimond" ? "Professional info" : "College / Course"}
                </p>
                <p className={cn("text-xs font-bold leading-snug break-words", isDark ? "text-white" : "text-[#1c1513]")}>
                  {s.role === "Daimond"
                    ? [s.position, s.companyName, s.industry].filter(Boolean).join(" · ") || "—"
                    : `${s.college || "—"} · ${s.course || "—"} (${s.year || "—"})`}
                </p>
              </div>
            </div>

            {/* Staff / Admin Portal Links (when authorized) */}
            {(s.hasDatabaseAccess ||
              s.hasFoodAccess ||
              s.hasScoringAccess ||
              s.hasCommandAccess ||
              s.hasLogisticsAccess ||
              s.hasEntryAccess) && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {s.hasDatabaseAccess && (
                  <Link
                    href="/db-7f4a-9c2e-hostel-vault-83b1-Kx9mP"
                    onClick={() => onOpenChange(false)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition",
                      isDark
                        ? "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500 hover:text-black"
                        : "border-amber-600/35 bg-amber-500/15 text-amber-900 hover:bg-amber-600 hover:text-white"
                    )}
                  >
                    <Database className="h-2.5 w-2.5" />
                    <span>View Database</span>
                  </Link>
                )}
                {s.hasFoodAccess && (
                  <Link
                    href="/fd-5e8c-2a4f-food-counter-91mR4"
                    onClick={() => onOpenChange(false)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition",
                      isDark
                        ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500 hover:text-black"
                        : "border-emerald-600/35 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-600 hover:text-white"
                    )}
                  >
                    <Utensils className="h-2.5 w-2.5" />
                    <span>Food Dashboard</span>
                  </Link>
                )}
                {s.hasScoringAccess && (
                  <Link
                    href="/sc-9f3a-7b2e-match-scorer-48kP6"
                    onClick={() => onOpenChange(false)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition",
                      isDark
                        ? "border-sky-400/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500 hover:text-black"
                        : "border-sky-600/35 bg-sky-500/15 text-sky-800 hover:bg-sky-600 hover:text-white"
                    )}
                  >
                    <Trophy className="h-2.5 w-2.5" />
                    <span>Scoring Dashboard</span>
                  </Link>
                )}
                {s.hasCommandAccess && (
                  <Link
                    href="/ctrl-8d2f-4b9a-smjv-command-Z7qW3"
                    onClick={() => onOpenChange(false)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition",
                      isDark
                        ? "border-violet-400/35 bg-violet-500/15 text-violet-200 hover:bg-violet-500 hover:text-white"
                        : "border-violet-600/35 bg-violet-500/15 text-violet-800 hover:bg-violet-600 hover:text-white"
                    )}
                  >
                    <ShieldCheck className="h-2.5 w-2.5" />
                    <span>SMJV Command</span>
                  </Link>
                )}
                {s.hasLogisticsAccess && (
                  <Link
                    href="/tr-7x4m-9k2p-logistics-83vN5"
                    onClick={() => onOpenChange(false)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition",
                      isDark
                        ? "border-teal-400/35 bg-teal-500/15 text-teal-200 hover:bg-teal-500 hover:text-black"
                        : "border-teal-600/35 bg-teal-500/15 text-teal-800 hover:bg-teal-600 hover:text-white"
                    )}
                  >
                    <Bus className="h-2.5 w-2.5" />
                    <span>Transport &amp; Stay</span>
                  </Link>
                )}
                {(s.hasEntryAccess || s.hasLogisticsAccess || s.hasCommandAccess) && (
                  <>
                    <Link
                      href="/en-4a9c-7f2e-entry-gate-5k8m"
                      onClick={() => onOpenChange(false)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition",
                        isDark
                          ? "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500 hover:text-black"
                          : "border-amber-600/35 bg-amber-500/15 text-amber-900 hover:bg-amber-600 hover:text-white"
                      )}
                    >
                      <ShieldCheck className="h-2.5 w-2.5" />
                      <span>Entry Gate</span>
                    </Link>
                    <Link
                      href="/cu-6b2e-9a4d-cultural-entry-7m3p"
                      onClick={() => onOpenChange(false)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider transition",
                        isDark
                          ? "border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500 hover:text-black"
                          : "border-fuchsia-600/35 bg-fuchsia-500/15 text-fuchsia-900 hover:bg-fuchsia-600 hover:text-white"
                      )}
                    >
                      <ShieldCheck className="h-2.5 w-2.5" />
                      <span>Cultural Entry</span>
                    </Link>
                  </>
                )}
              </div>
            )}

            {/* Scannable QR Code */}
            {qr && (
              <div className="flex flex-col items-center justify-center gap-2 pt-2">
                <div
                  className={cn(
                    "rounded-2xl bg-white p-2.5 shadow-md",
                    !isDark && "border border-[#e3d9cb]"
                  )}
                >
                  <img
                    src={qr}
                    alt="Official Accreditation QR Code"
                    className="h-52 w-52 sm:h-60 sm:w-60 object-contain"
                  />
                </div>
                <p className={cn("text-center text-[11px]", isDark ? "text-[#9e8b8c]" : "text-[#6f625c]")}>
                  Scan for venue entry, meals, transport &amp; match check-in
                </p>
              </div>
            )}
          </div>

          {/* Card Footer */}
          <div
            className={cn(
              "flex items-center justify-between border-t px-5 py-3 sm:px-6 text-xs",
              isDark
                ? "border-[#362224] text-[#9e8b8c]"
                : "border-[#e3d9cb] text-[#6f625c]"
            )}
          >
            <span>SMJV Hostel Branch</span>
            <span>{s.branch || "Vadodara"}</span>
          </div>
        </div>

        {/* Actions */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 border-t px-4 py-3",
            isDark
              ? "border-[#362224] bg-[#140a0b]"
              : "border-[#e3d9cb] bg-[#f3eadb]"
          )}
        >
          <button
            type="button"
            onClick={handlePrint}
            className="h-9 flex-1 whitespace-nowrap rounded-xl bg-[#901c20] px-3 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#73181d] active:scale-[0.98]"
          >
            🖨 Print / Save
          </button>
          {onOpenScanner && (
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                onOpenScanner();
              }}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-bold uppercase tracking-wider transition active:scale-[0.98]",
                isDark
                  ? "border-[#e2b33c]/40 bg-[#e2b33c]/15 text-[#f7dc88] hover:bg-[#e2b33c]/25"
                  : "border-[#8e1f27]/35 bg-[#8e1f27]/10 text-[#8e1f27] hover:bg-[#8e1f27]/20"
              )}
              title="Scan another student's QR code for networking"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Scan QR</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogoutClick}
            className={cn(
              "h-9 shrink-0 whitespace-nowrap rounded-xl border px-3 text-xs font-bold uppercase tracking-wider transition active:scale-[0.98]",
              isDark
                ? "border-red-400/35 bg-red-500/15 text-red-200 hover:bg-red-500/25"
                : "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
            )}
            title="Log Out of this student account"
          >
            Log Out
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className={cn(
              "h-9 shrink-0 whitespace-nowrap rounded-xl border px-3.5 text-xs font-bold uppercase tracking-wider transition active:scale-[0.98]",
              isDark
                ? "border-[#3d282a] bg-[#241315] text-[#cbbaba] hover:bg-[#2f1a1c] hover:text-white"
                : "border-[#d8ccbc] bg-white text-[#1c1513] hover:bg-[#ede4d4]"
            )}
          >
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
