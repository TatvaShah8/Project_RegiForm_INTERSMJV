"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Check,
  MapPin,
  Radio,
  RefreshCw,
  Share2,
  Sparkles,
  Tv,
} from "lucide-react";
import { NewUiShell } from "@/components/new-ui/NewUiShell";
import { toEmbedStreamUrl } from "@/lib/match-scoring";

export interface InaugurationData {
  status: "upcoming" | "live" | "completed";
  streamUrl: string;
  title: string;
  venue: string;
  dateTime: string;
  note: string;
  updatedAt?: string | null;
}

export function InaugurationMatchView({
  initialData,
  apiEndpoint = "/api/inauguration",
  broadcastLabel = "Inauguration Broadcast",
}: {
  initialData: InaugurationData;
  apiEndpoint?: string;
  broadcastLabel?: string;
}) {
  const [data, setData] = React.useState<InaugurationData>(initialData);
  const [refreshing, setRefreshing] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const fetchLatest = React.useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(apiEndpoint, { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as InaugurationData;
        setData(next);
      }
    } finally {
      setRefreshing(false);
    }
  }, [apiEndpoint]);

  React.useEffect(() => {
    const t = setInterval(() => {
      void fetchLatest();
    }, 10000);
    return () => clearInterval(t);
  }, [fetchLatest]);

  const embedUrl = toEmbedStreamUrl(data.streamUrl);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleWhatsAppShare = () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = `Watch ${data.title} — SMJV Youth Festival 2026 live from ${data.venue}: ${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <NewUiShell hideFooter>
      <div className="mx-auto w-full max-w-4xl flex-1 px-4 pb-16 pt-6 md:px-6">
        {/* Top Meta & Share */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/live"
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-xs transition hover:opacity-80 no-underline"
            style={{
              borderColor: "var(--line)",
              background: "var(--card)",
              color: "var(--ink)",
              textDecoration: "none",
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Live Hub
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-xs text-fest-label">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]">
              <Calendar className="h-3.5 w-3.5 text-[var(--maroon)]" />
              {data.dateTime}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--maroon)]" />
              {data.venue}
            </span>
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Share"}
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex items-center gap-1 rounded-full bg-[#25D366] px-3 py-1 font-semibold text-white"
            >
              WhatsApp
            </button>
          </div>
        </div>

        {/* 1. LIVE STREAM CARD */}
        <section className="mb-5 overflow-hidden rounded-[18px] border border-[rgba(246,238,221,0.14)] bg-[#1B0F11] shadow-[0_14px_34px_rgba(27,15,17,0.14)]">
          <div className="flex items-center justify-between border-b border-[rgba(246,238,221,0.12)] px-4 py-2.5 text-xs text-[#F6EEDD]/80">
            <div className="flex items-center gap-2 font-mono font-semibold uppercase tracking-wider">
              <Radio
                className={`h-3.5 w-3.5 ${
                  data.status === "live" ? "text-rose-400 animate-pulse" : "text-amber-400"
                }`}
              />
              <span>{broadcastLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => void fetchLatest()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(246,238,221,0.22)] bg-[rgba(246,238,221,0.10)] px-2.5 py-1 text-[11px] font-bold text-[#F6EEDD] hover:bg-[rgba(246,238,221,0.18)]"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {embedUrl ? (
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={embedUrl}
                title={data.title}
                className="h-full w-full"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="flex aspect-[16/7] w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(142,31,39,0.28),rgba(27,15,17,0.96)_72%)] px-6 py-10 text-center">
              <Tv className="h-10 w-10 text-amber-400/80" />
              <p className="mt-3 font-display text-lg uppercase tracking-wide text-white">
                {data.status === "completed"
                  ? "Inauguration Ceremony Concluded"
                  : "Live Stream Starting Soon"}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                {data.title} · {data.venue}
              </p>
            </div>
          )}
        </section>

        {/* 2. EVENT HERO / DETAILS CARD */}
        <section className="rounded-2xl border border-slate-800 bg-[#1f2124] p-5 text-white shadow-xl md:px-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-400">
              SMJV YOUTH FESTIVAL 2026 · OPENING CEREMONY
            </span>
            <span
              className={`rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold uppercase ${
                data.status === "live"
                  ? "border-rose-500/50 bg-rose-500/15 text-rose-400 animate-pulse"
                  : data.status === "completed"
                    ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                    : "border-amber-400/40 bg-amber-400/10 text-amber-300"
              }`}
            >
              {data.status}
            </span>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-xl uppercase tracking-wide text-white md:text-2xl">
                {data.title}
              </h1>
              <p className="mt-1 text-sm text-slate-300">{data.note}</p>
            </div>
          </div>
        </section>
      </div>
    </NewUiShell>
  );
}
