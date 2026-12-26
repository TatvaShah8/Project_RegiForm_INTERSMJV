"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, RefreshCw, ExternalLink, Copy, Check, Radio, Save, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Day1OtpItem {
  division: "boys" | "girls";
  sport: string;
  matchNo: string;
  time: string;
  teams: string;
  matchSlug: string;
  code: string | null;
}

export function MatchCodeGeneratorCard({
  getToken,
}: {
  getToken: () => Promise<string>;
}) {
  const { toast } = useToast();
  const [inaugStatus, setInaugStatus] = React.useState<"upcoming" | "live" | "completed">("upcoming");
  const [inaugUrl, setInaugUrl] = React.useState("");
  const [savingInaug, setSavingInaug] = React.useState(false);
  const [closingStatus, setClosingStatus] = React.useState<"upcoming" | "live" | "completed">("upcoming");
  const [closingUrl, setClosingUrl] = React.useState("");
  const [savingClosing, setSavingClosing] = React.useState(false);

  const [selectedDay, setSelectedDay] = React.useState<"day1" | "day2" | "day3">("day2");
  const [day1DivFilter, setDay1DivFilter] = React.useState<"all" | "boys" | "girls">("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [day1Codes, setDay1Codes] = React.useState<Day1OtpItem[]>([]);
  const [loadingDay1, setLoadingDay1] = React.useState(true);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const [editingStreamKey, setEditingStreamKey] = React.useState<string | null>(null);
  const [streamDraft, setStreamDraft] = React.useState("");
  const [savingStream, setSavingStream] = React.useState(false);

  const loadDay1Codes = React.useCallback(async (day: "day1" | "day2" | "day3" = selectedDay) => {
    setLoadingDay1(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/admin/scoring/code?list=${day}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.ok) {
        const d = await res.json();
        setDay1Codes(d.items ?? []);
      }
    } catch {
      // Ignore transient load error
    } finally {
      setLoadingDay1(false);
    }
  }, [getToken, selectedDay]);

  React.useEffect(() => {
    void loadDay1Codes(selectedDay);
  }, [loadDay1Codes, selectedDay]);

  React.useEffect(() => {
    fetch("/api/inauguration", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setInaugStatus(d.status || "upcoming");
        setInaugUrl(d.streamUrl || "");
      })
      .catch(() => {});
    fetch("/api/closing", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setClosingStatus(d.status || "upcoming");
        setClosingUrl(d.streamUrl || "");
      })
      .catch(() => {});
  }, []);

  const handleSaveClosing = async () => {
    setSavingClosing(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/closing", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: closingStatus,
          streamUrl: closingUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save closing ceremony stream");
      toast({
        title: "CLOSING CEREMONY STREAM UPDATED",
        description: `Status: ${data.status.toUpperCase()} · /closing updated.`,
      });
    } catch (err) {
      toast({
        title: "ERROR",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setSavingClosing(false);
    }
  };

  const handleSaveInauguration = async () => {
    setSavingInaug(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/inauguration", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: inaugStatus,
          streamUrl: inaugUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save inauguration stream");
      toast({
        title: "INAUGURATION STREAM UPDATED",
        description: `Status: ${data.status.toUpperCase()} · /inauguration updated.`,
      });
    } catch (err) {
      toast({
        title: "ERROR",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setSavingInaug(false);
    }
  };

  const handleSaveMatchStream = async (item: Day1OtpItem) => {
    setSavingStream(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/scoring", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          division: item.division,
          sport: item.sport,
          matchSlug: item.matchSlug,
          streamUrl: streamDraft.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save live stream URL");
      toast({
        title: "LIVE STREAM UPDATED",
        description: streamDraft.trim()
          ? `Stream URL saved for Match ${item.matchNo}.`
          : `Stream URL cleared for Match ${item.matchNo}.`,
      });
      setEditingStreamKey(null);
      setStreamDraft("");
    } catch (err) {
      toast({
        title: "STREAM SAVE ERROR",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setSavingStream(false);
    }
  };

  const openStreamEditor = async (item: Day1OtpItem) => {
    const rowKey = `${item.division}-${item.sport}-${item.matchSlug}`;
    if (editingStreamKey === rowKey) {
      setEditingStreamKey(null);
      return;
    }
    setEditingStreamKey(rowKey);
    setStreamDraft("");
    try {
      const token = await getToken();
      const res = await fetch(
        `/api/admin/scoring?division=${item.division}&sport=${encodeURIComponent(item.sport)}&matchSlug=${encodeURIComponent(item.matchSlug)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }
      );
      if (res.ok) {
        const d = await res.json();
        setStreamDraft(d.match?.streamUrl ?? "");
      }
    } catch {
      // Leave blank if fetch fails
    }
  };

  const filteredRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return day1Codes.filter((r) => {
      if (day1DivFilter !== "all" && r.division !== day1DivFilter) return false;
      if (!q) return true;
      return (
        r.sport.toLowerCase().includes(q) ||
        r.matchNo.toLowerCase().includes(q) ||
        r.teams.toLowerCase().includes(q) ||
        (r.code ?? "").includes(q)
      );
    });
  }, [day1Codes, day1DivFilter, searchQuery]);

  return (
    <div className="rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4 shadow-sm">
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-fest-orange" />
          <div>
            <h3 className="font-display text-base uppercase text-fest-deep">
              {selectedDay === "day1" ? "Day 1" : selectedDay === "day2" ? "Day 2" : "Day 3"} Fixed Scorer Match OTPs ({day1Codes.length})
            </h3>
            <p className="text-xs text-fest-label">
              Fixed 6-digit unlock codes for all {selectedDay === "day1" ? "Day 1" : selectedDay === "day2" ? "Day 2" : "Day 3"} matches. Share these with match scorers on the Scorer Portal.
            </p>
          </div>
        </div>
        <Link
          href="/sc-9f3a-7b2e-match-scorer-48kP6"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#8e1f27] px-3.5 py-2 font-display text-xs uppercase text-white shadow-xs transition hover:bg-[#73181d]"
        >
          Open Scorer Portal <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Filters & Search */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["day1", "day2", "day3"] as const).map((dayOpt) => (
            <button
              key={dayOpt}
              type="button"
              onClick={() => setSelectedDay(dayOpt)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold uppercase transition ${
                selectedDay === dayOpt
                  ? "bg-slate-900 text-amber-300 shadow-xs"
                  : "border border-fest-border bg-white text-black hover:bg-amber-100/60"
              }`}
            >
              {dayOpt === "day1" ? "Day 1" : dayOpt === "day2" ? "Day 2" : "Day 3"}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-amber-300/80" />
          {(["all", "boys", "girls"] as const).map((divOpt) => (
            <button
              key={divOpt}
              type="button"
              onClick={() => setDay1DivFilter(divOpt)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold uppercase transition ${
                day1DivFilter === divOpt
                  ? "bg-[#8e1f27] text-white shadow-xs"
                  : "border border-fest-border bg-white text-black hover:bg-amber-100/60"
              }`}
            >
              {divOpt}
            </button>
          ))}
        </div>

        <div className="flex flex-1 items-center gap-2 sm:max-w-xs">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sport, match, team..."
              className="w-full rounded-xl border border-fest-border bg-white py-1.5 pl-8 pr-3 text-xs text-black placeholder:text-slate-400 outline-none focus:border-fest-orange"
            />
          </div>
          <button
            type="button"
            disabled={loadingDay1}
            onClick={() => void loadDay1Codes()}
            className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-bold text-black hover:bg-amber-100/60 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingDay1 ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Day 1 Fixed OTP Table */}
      <div className="max-h-96 overflow-y-auto rounded-xl border border-fest-border bg-white">
        <table className="w-full border-collapse text-left text-xs text-black">
          <thead className="sticky top-0 z-10 bg-amber-100/90 text-[11px] font-bold uppercase text-fest-deep">
            <tr>
              <th className="border-b px-3 py-2">Div</th>
              <th className="border-b px-3 py-2">Sport</th>
              <th className="border-b px-3 py-2">Match</th>
              <th className="border-b px-3 py-2">Time</th>
              <th className="border-b px-3 py-2">Teams</th>
              <th className="border-b px-3 py-2">OTP</th>
              <th className="border-b px-3 py-2 text-right">Stream</th>
            </tr>
          </thead>
          <tbody>
            {loadingDay1 && day1Codes.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                  Loading Day 1 OTPs...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                  No Day 1 matches found.
                </td>
              </tr>
            ) : (
              filteredRows.map((r) => {
                const rowKey = `${r.division}-${r.sport}-${r.matchSlug}`;
                const isCopied = copiedKey === rowKey;
                const isEditingStream = editingStreamKey === rowKey;
                return (
                  <React.Fragment key={rowKey}>
                    <tr className="border-b last:border-b-0 hover:bg-amber-50/40">
                      <td className="px-3 py-2 font-bold uppercase">{r.division}</td>
                      <td className="px-3 py-2 font-medium">{r.sport}</td>
                      <td className="px-3 py-2 font-mono font-bold">{r.matchNo}</td>
                      <td className="px-3 py-2 text-[11px] text-slate-600 whitespace-nowrap">{r.time}</td>
                      <td className="px-3 py-2 font-semibold">{r.teams}</td>
                      <td className="px-3 py-2">
                        {r.code ? (
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(r.code || "");
                              setCopiedKey(rowKey);
                              setTimeout(() => {
                                setCopiedKey((curr) => (curr === rowKey ? null : curr));
                              }, 1500);
                              toast({
                                title: "OTP Copied",
                                description: `${r.matchNo} (${r.teams}): ${r.code}`,
                              });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-amber-300 transition hover:bg-slate-800"
                            title="Click to copy OTP"
                          >
                            {r.code}
                            {isCopied ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3 text-amber-200/80" />
                            )}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => void openStreamEditor(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-fest-border bg-white px-2 py-1 text-[11px] font-bold text-fest-deep hover:bg-amber-50"
                        >
                          <Radio className="h-3 w-3 text-rose-600" />
                          {isEditingStream ? "Close" : "Stream"}
                        </button>
                      </td>
                    </tr>
                    {isEditingStream && (
                      <tr className="border-b bg-amber-50/60">
                        <td colSpan={7} className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold uppercase text-fest-deep">
                              Live Stream URL ({r.matchNo}):
                            </span>
                            <input
                              type="url"
                              value={streamDraft}
                              onChange={(e) => setStreamDraft(e.target.value)}
                              placeholder="https://www.youtube.com/live/..."
                              className="min-w-[220px] flex-1 rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-slate-400 outline-none focus:border-fest-orange"
                            />
                            <button
                              type="button"
                              disabled={savingStream}
                              onClick={() => void handleSaveMatchStream(r)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#8e1f27] px-3 py-1.5 text-[11px] font-bold uppercase text-white hover:bg-[#73181d] disabled:opacity-50"
                            >
                              <Save className="h-3 w-3" />
                              {savingStream ? "Saving..." : "Save"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Inauguration Ceremony Stream Control */}
      <div className="mt-3 flex flex-col gap-2 border-t border-amber-300/50 pt-3 sm:flex-row sm:items-center">
        <div className="flex shrink-0 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-fest-deep">
          <Radio className="h-4 w-4 text-amber-600" />
          <span>Inauguration (/inauguration)</span>
        </div>
        <select
          value={inaugStatus}
          onChange={(e) => setInaugStatus(e.target.value as "upcoming" | "live" | "completed")}
          className="rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-bold uppercase text-black"
        >
          <option value="upcoming">Upcoming</option>
          <option value="live">Live</option>
          <option value="completed">Completed</option>
        </select>
        <input
          type="url"
          value={inaugUrl}
          onChange={(e) => setInaugUrl(e.target.value)}
          placeholder="https://www.youtube.com/live/..."
          className="w-full min-w-0 flex-1 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs text-black placeholder:text-slate-400 outline-none focus:border-fest-orange"
        />
        <button
          type="button"
          disabled={savingInaug}
          onClick={() => void handleSaveInauguration()}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#8e1f27] px-4 py-2 font-display text-xs uppercase text-white shadow-xs transition hover:bg-[#73181d] disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {savingInaug ? "Saving..." : "Save Inauguration"}
        </button>
      </div>

      {/* Closing Ceremony Stream Control */}
      <div className="mt-3 flex flex-col gap-2 border-t border-amber-300/50 pt-3 sm:flex-row sm:items-center">
        <div className="flex shrink-0 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-fest-deep">
          <Radio className="h-4 w-4 text-amber-600" />
          <span>Closing (/closing)</span>
        </div>
        <select
          value={closingStatus}
          onChange={(e) => setClosingStatus(e.target.value as "upcoming" | "live" | "completed")}
          className="rounded-xl border border-fest-border bg-white px-2.5 py-2 text-xs font-bold uppercase text-black"
        >
          <option value="upcoming">Upcoming</option>
          <option value="live">Live</option>
          <option value="completed">Completed</option>
        </select>
        <input
          type="url"
          value={closingUrl}
          onChange={(e) => setClosingUrl(e.target.value)}
          placeholder="https://www.youtube.com/live/..."
          className="w-full min-w-0 flex-1 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs text-black placeholder:text-slate-400 outline-none focus:border-fest-orange"
        />
        <button
          type="button"
          disabled={savingClosing}
          onClick={() => void handleSaveClosing()}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#8e1f27] px-4 py-2 font-display text-xs uppercase text-white shadow-xs transition hover:bg-[#73181d] disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {savingClosing ? "Saving..." : "Save Closing"}
        </button>
      </div>
    </div>
  );
}
