"use client";

import * as React from "react";
import QRCode from "qrcode";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  Printer,
  ShieldCheck,
  Upload,
  User,
} from "lucide-react";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { BLOOD_GROUPS, RELATIONS, YEARS_OF_STUDY } from "@/lib/fest";
import { printPassCard } from "@/lib/print-pass";
import { auth } from "@/lib/firebase";
import {
  isUserEmailVerified,
  logoutFirebase,
  registerWithEmailPassword,
  signInWithGoogle,
} from "@/lib/auth-service";
import { useRegister } from "@/lib/store";

const BOYS_BRANCHES = [
  "Vadodara",
  "Ahmedabad",
  "Andheri, Mumbai",
  "Sandhurst Road, Mumbai",
  "Pune",
  "Vallabh Vidyanagar",
  "Bhavnagar",
];

const GIRLS_BRANCHES = [
  "Vadodara",
  "Ahmedabad",
  "Vallabh Vidyanagar",
  "Pune",
  "Surat",
];

interface HeliumSuccessResult {
  passNo: string;
  participant: {
    name: string;
    grNo: string;
    branch: string;
    gender: string;
    bloodGroup: string;
    dob: string;
    mobile: string;
    email: string;
    college: string;
    course: string;
    year: string;
    photo: string | null;
  };
}

async function compressPhotoForUpload(file: File): Promise<File> {
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("read failed"));
      reader.onerror = () => reject(new Error("read error"));
      reader.readAsDataURL(file);
    });
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("image load failed"));
      el.src = dataUrl;
    });
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85)
    );
    if (!blob) return file;
    return new File([blob], "portrait.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function HeliumFormClient() {
  const loginAccount = useRegister((s) => s.loginAccount);

  const [step, setStep] = React.useState<1 | 2>(1);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [emailVerified, setEmailVerified] = React.useState(false);
  const [awaitingEmailLink, setAwaitingEmailLink] = React.useState(false);
  const [verifyingAuth, setVerifyingAuth] = React.useState(false);
  const [authNotice, setAuthNotice] = React.useState<string | null>(null);

  const [firstName, setFirstName] = React.useState("");
  const [middleName, setMiddleName] = React.useState("");
  const [surname, setSurname] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [grnumber, setGrnumber] = React.useState("");
  const [gender, setGender] = React.useState<"MALE" | "FEMALE" | "">("");
  const [branch, setBranch] = React.useState("");
  const [dob, setDob] = React.useState("");
  const [bloodGroup, setBloodGroup] = React.useState("");
  const [homeTown, setHomeTown] = React.useState("");
  const [college, setCollege] = React.useState("");
  const [course, setCourse] = React.useState("");
  const [year, setYear] = React.useState("");
  const [emergency, setEmergency] = React.useState("");
  const [relation, setRelation] = React.useState("");
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = React.useState<string | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<HeliumSuccessResult | null>(null);
  const [qrUrl, setQrUrl] = React.useState("");

  const availableBranches =
    gender === "MALE" ? BOYS_BRANCHES : gender === "FEMALE" ? GIRLS_BRANCHES : [];

  React.useEffect(() => {
    if (branch && !availableBranches.includes(branch)) {
      setBranch("");
    }
  }, [availableBranches, branch]);

  React.useEffect(() => {
    if (!result?.passNo) return;
    const cleanPass = result.passNo.replace(/^#/, "").trim();
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://intersmjv.org";
    const payload = `${origin}/pass/${encodeURIComponent(cleanPass)}`;
    QRCode.toDataURL(payload, {
      margin: 1,
      width: 360,
      color: { dark: "#0A0E2A", light: "#FFFFFF" },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(""));
  }, [result]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setPhotoFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = () =>
        setPhotoPreview(typeof reader.result === "string" ? reader.result : null);
      reader.readAsDataURL(file);
    } else {
      setPhotoPreview(null);
    }
  };

  React.useEffect(() => {
    if (!awaitingEmailLink || emailVerified) return;
    const timer = setInterval(async () => {
      const current = auth?.currentUser;
      if (!current) return;
      try {
        await current.reload();
        if (isUserEmailVerified(current)) {
          setEmailVerified(true);
          setAwaitingEmailLink(false);
          setAuthNotice("Email verified!");
          setStep(2);
        }
      } catch {}
    }, 2500);
    return () => clearInterval(timer);
  }, [awaitingEmailLink, emailVerified]);

  const pwRules = React.useMemo(
    () => [
      { label: "8+ characters", met: password.length >= 8 },
      { label: "1 number (0-9)", met: /\d/.test(password) },
      { label: "1 lowercase (a-z)", met: /[a-z]/.test(password) },
      { label: "1 uppercase (A-Z)", met: /[A-Z]/.test(password) },
      { label: "1 special char (!@#...)", met: /[^a-zA-Z0-9]/.test(password) },
    ],
    [password]
  );

  const handleSendEmailVerification = async () => {
    setError(null);
    setAuthNotice(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (!/[a-z]/.test(password)) {
      setError("Include at least one lowercase letter (a-z).");
      return;
    }
    if (!/[A-Z]/.test(password)) {
      setError("Include at least one uppercase letter (A-Z).");
      return;
    }
    if (!/\d/.test(password)) {
      setError("Include at least one number (0-9).");
      return;
    }
    if (!/[^a-zA-Z0-9]/.test(password)) {
      setError("Include at least one special character (!@#...).");
      return;
    }
    setVerifyingAuth(true);
    try {
      const res = await registerWithEmailPassword(email.trim(), password);
      if (!res.ok) {
        setError(res.error || "Could not create Firebase account.");
        return;
      }
      if (res.user && isUserEmailVerified(res.user)) {
        setEmailVerified(true);
        setAwaitingEmailLink(false);
        setAuthNotice("Email verified!");
        setStep(2);
      } else {
        setAwaitingEmailLink(true);
        setAuthNotice(
          `Verification link sent to ${email.trim()}. Click the link in your inbox (or Spam) — this page will continue automatically.`
        );
      }
    } finally {
      setVerifyingAuth(false);
    }
  };

  const handleGoogleVerify = async () => {
    setError(null);
    setAuthNotice(null);
    setVerifyingAuth(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok || !res.user) {
        setError(res.error || "Google verification failed.");
        return;
      }
      if (res.email) setEmail(res.email);
      setEmailVerified(true);
      setAuthNotice("Verified with Google!");
      setStep(2);
    } finally {
      setVerifyingAuth(false);
    }
  };

  const handleUseDifferentEmail = async () => {
    setError(null);
    setAuthNotice(null);
    setEmailVerified(false);
    setPassword("");
    setStep(1);
    await logoutFirebase().catch(() => {});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!photoFile) {
      setError("Please upload 1 portrait photo.");
      return;
    }

    setSubmitting(true);
    try {
      const currentUser = auth?.currentUser;
      if (!currentUser) {
        setError("Please verify your Email & Password (or Verify with Google) in Step 1.");
        setStep(1);
        return;
      }
      await currentUser.reload();
      if (!isUserEmailVerified(currentUser)) {
        setError("Please verify your email address in Step 1 before submitting.");
        setStep(1);
        return;
      }

      const token = await currentUser.getIdToken(true);
      const fd = new FormData();
      fd.append("email", (currentUser.email || email).trim());
      fd.append("firstName", firstName.trim());
      fd.append("middleName", middleName.trim());
      fd.append("surname", surname.trim());
      fd.append("phone", phone.trim());
      fd.append("grnumber", grnumber.trim());
      fd.append("gender", gender);
      fd.append("branch", branch);
      fd.append("dob", dob);
      fd.append("bloodGroup", bloodGroup);
      fd.append("homeTown", homeTown.trim());
      fd.append("college", college.trim());
      fd.append("course", course.trim());
      fd.append("year", year);
      fd.append("emergency", emergency.trim());
      fd.append("relation", relation);
      const uploadPhoto = await compressPhotoForUpload(photoFile);
      fd.append("photo", uploadPhoto);

      const res = await fetch("/api/registration/helium", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: fd,
      });
      const text = await res.text();
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Could not submit form (HTTP ${res.status}).`);
      }

      const meRes = await fetch("/api/registration/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.account) {
          loginAccount(meData.account);
        }
      }

      setResult(data as HeliumSuccessResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    if (!result) return;
    const p = result.participant;
    printPassCard({
      name: p.name,
      grNo: p.grNo,
      branch: p.branch,
      bloodGroup: p.bloodGroup,
      age: "—",
      gender: p.gender === "MALE" ? "Male" : "Female",
      dob: p.dob,
      mobile: p.mobile,
      email: p.email,
      college: p.college,
      course: p.course,
      year: p.year,
      role: "HELIUM",
      division: p.gender === "MALE" ? "Male" : "Female",
      formType: "Helium",
      theme: "light",
      isVerified: true,
      sports: [],
      kit: "—",
      photo: p.photo || photoPreview,
      qr: qrUrl,
    });
  };

  return (
    <NewUiShell hideFooter>
      <div className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-8">
        <div
          className="rounded-2xl border p-5 shadow-lg sm:p-7"
          style={{
            background: "var(--card)",
            borderColor: "var(--line)",
            color: "var(--ink)",
          }}
        >
          <div className="mb-5 border-b pb-4" style={{ borderColor: "var(--line)" }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="inline-block rounded-full px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white"
                style={{ background: "var(--maroon)" }}
              >
                Helium
              </span>
              {!result && (
                <span className="font-mono text-[11px] font-bold uppercase" style={{ color: "var(--muted)" }}>
                  Step {step} of 2
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-2xl uppercase tracking-wide" style={{ color: "var(--ink)" }}>
              Helium
            </h1>
            <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
              Complete Step 1 (Account &amp; Verification) and Step 2 (Personal Details) to generate your SMJV Youth Festival 2026 ID Pass.
            </p>
          </div>

          {result ? (
            <div className="space-y-5 text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                Helium Registration Complete — You are logged in!
              </div>
              <div className="rounded-2xl border p-4 text-left" style={{ borderColor: "var(--line)" }}>
                <div className="flex items-center gap-3">
                  {result.participant.photo || photoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={result.participant.photo || photoPreview || ""}
                      alt={result.participant.name}
                      className="h-16 w-16 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-100">
                      <User className="h-6 w-6 text-slate-500" />
                    </div>
                  )}
                  <div>
                    <h2 className="text-lg font-extrabold">{result.participant.name}</h2>
                    <p className="text-xs" style={{ color: "var(--muted)" }}>
                      {result.participant.branch} · GR: {result.participant.grNo} ·{" "}
                      {result.participant.bloodGroup}
                    </p>
                    <p className="font-mono text-[11px] font-bold" style={{ color: "var(--maroon)" }}>
                      Pass: {result.passNo} · Form: Helium
                    </p>
                  </div>
                </div>
                {qrUrl && (
                  <div className="mt-4 flex justify-center">
                    <img
                      src={qrUrl}
                      alt="Helium Pass QR"
                      className="h-48 w-48 rounded-xl border bg-white p-2"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white"
                  style={{ background: "var(--maroon)" }}
                >
                  <Printer className="h-4 w-4" />
                  Print / Save ID Pass
                </button>
              </div>
            </div>
          ) : step === 1 ? (
            <div className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  {error}
                </div>
              )}

              <div className="space-y-3 rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    Step 1 · Email, Password &amp; Firebase Verification
                  </span>
                  {emailVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      <ShieldCheck className="h-3 w-3" /> Verified
                    </span>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold">Email *</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailVerified) setEmailVerified(false);
                      }}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border px-3 py-2 text-sm"
                      style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">Password *</label>
                    <div className="relative">
                      <input
                        required={!emailVerified}
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (emailVerified) setEmailVerified(false);
                        }}
                        placeholder="Min. 8 chars (e.g. Pass@123)"
                        className="w-full rounded-xl border px-3 py-2 pr-10 text-sm"
                        style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Password requirements checklist */}
                <div className="flex flex-wrap gap-1.5 font-mono text-[10.5px]">
                  {pwRules.map((rule) => (
                    <span
                      key={rule.label}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 transition-all ${
                        rule.met
                          ? "border-emerald-500/50 bg-emerald-500/15 font-bold text-emerald-700"
                          : "border-slate-200 bg-white/70 text-slate-500"
                      }`}
                    >
                      <span
                        className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                          rule.met
                            ? "bg-emerald-600 text-white"
                            : "border border-slate-300 text-transparent"
                        }`}
                      >
                        ✓
                      </span>
                      <span>{rule.label}</span>
                    </span>
                  ))}
                </div>

                <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={verifyingAuth}
                    onClick={handleSendEmailVerification}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold uppercase tracking-wider text-white shadow-xs transition hover:opacity-90 disabled:opacity-60"
                    style={{ background: "var(--maroon)" }}
                  >
                    {verifyingAuth || awaitingEmailLink ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MailCheck className="h-3.5 w-3.5" />
                    )}
                    <span>{awaitingEmailLink ? "Waiting for Verification..." : "Verify Email"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={verifyingAuth}
                    onClick={handleGoogleVerify}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold uppercase tracking-wider transition hover:bg-black/5 disabled:opacity-60"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  >
                    <span>Verify with Google</span>
                  </button>
                </div>
                {emailVerified && (
                  <button
                    type="button"
                    onClick={handleUseDifferentEmail}
                    className="text-xs font-bold underline"
                    style={{ color: "var(--muted)" }}
                  >
                    Use a different email
                  </button>
                )}

                {authNotice && (
                  <p className="text-xs font-semibold text-emerald-700">{authNotice}</p>
                )}
              </div>

              {emailVerified && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(2);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold uppercase tracking-wider text-white"
                  style={{ background: "var(--maroon)" }}
                >
                  <span>Continue to Step 2</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5" style={{ borderColor: "var(--line)" }}>
                <div className="text-xs">
                  <span className="font-bold">Verified Account: </span>
                  <span className="font-mono">{auth?.currentUser?.email || email}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold"
                  style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Step 1
                </button>
              </div>

              {/* Name Row */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">First Name *</label>
                  <input
                    required
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Middle Name *</label>
                  <input
                    required
                    type="text"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Surname *</label>
                  <input
                    required
                    type="text"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
              </div>

              {/* Mobile, GR, Gender, Branch */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Mobile Number *</label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit mobile"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">GR Number *</label>
                  <input
                    required
                    type="text"
                    value={grnumber}
                    onChange={(e) => setGrnumber(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Gender *</label>
                  <select
                    required
                    value={gender}
                    onChange={(e) => setGender(e.target.value as "MALE" | "FEMALE" | "")}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  >
                    <option value="">-- Select Gender --</option>
                    <option value="MALE">Male (Boys)</option>
                    <option value="FEMALE">Female (Girls)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Hostel Branch *</label>
                  <select
                    required
                    disabled={!gender}
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm disabled:opacity-60"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  >
                    <option value="">{gender ? "-- Select Branch --" : "Select Gender First"}</option>
                    {availableBranches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* DOB, Blood Group, Home Town */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">Date of Birth *</label>
                  <input
                    required
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Blood Group *</label>
                  <select
                    required
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  >
                    <option value="">-- Select --</option>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Home Town *</label>
                  <input
                    required
                    type="text"
                    value={homeTown}
                    onChange={(e) => setHomeTown(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
              </div>

              {/* College, Course, Year */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">College *</label>
                  <input
                    required
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Course *</label>
                  <input
                    required
                    type="text"
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Year *</label>
                  <select
                    required
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  >
                    <option value="">-- Select Year --</option>
                    {YEARS_OF_STUDY.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Emergency Contact & Relation */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Emergency Contact Number *</label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10-digit emergency number"
                    value={emergency}
                    onChange={(e) => setEmergency(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Relation *</label>
                  <select
                    required
                    value={relation}
                    onChange={(e) => setRelation(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-sm"
                    style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}
                  >
                    <option value="">-- Select Relation --</option>
                    {RELATIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Portrait Photo */}
              <div>
                <label className="mb-1 block text-xs font-bold">1 Portrait Photo *</label>
                <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3" style={{ borderColor: "var(--line)" }}>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold" style={{ borderColor: "var(--line)", background: "#fff", color: "#1c1513" }}>
                    <Upload className="h-4 w-4" />
                    <span>{photoFile ? "Change Photo" : "Upload Photo"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                  {photoPreview && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoPreview}
                      alt="Preview"
                      className="h-14 w-14 rounded-xl border object-cover"
                    />
                  )}
                  <span className="text-xs" style={{ color: "var(--muted)" }}>
                    {photoFile ? photoFile.name : "JPG, PNG, or WebP (max 15 MB)"}
                  </span>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold uppercase tracking-wider text-white transition disabled:opacity-60"
                style={{ background: "var(--maroon)" }}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? "Submitting..." : "Submit Helium Form"}
              </button>
            </form>
          )}
        </div>
      </div>
    </NewUiShell>
  );
}
