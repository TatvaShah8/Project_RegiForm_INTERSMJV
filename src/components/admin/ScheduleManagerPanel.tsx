"use client";

import * as React from "react";
import {
  Calendar,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  RefreshCw,
  MapPin,
  Clock,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  canAccessDivision,
  canAccessSport,
  type AdminAccessProfile,
  type DivisionScope,
} from "@/lib/admin-access";
import type { MatchStatus, ScheduleDay, ScheduleMatch } from "@/lib/schedule";

interface ScheduleManagerPanelProps {
  getToken: () => Promise<string>;
  currentAccess: AdminAccessProfile;
}

const MATCH_STATUSES: { value: MatchStatus; label: string }[] = [
  { value: "scheduled", label: "Scheduled" },
  { value: "live", label: "Live Now" },
  { value: "delayed", label: "Delayed" },
  { value: "completed", label: "Completed" },
];

export function ScheduleManagerPanel({
  getToken,
  currentAccess,
}: ScheduleManagerPanelProps) {
  const { toast } = useToast();
  const initialDivision: DivisionScope = canAccessDivision(currentAccess, "boys")
    ? "boys"
    : "girls";

  const [division, setDivision] = React.useState<DivisionScope>(initialDivision);
  const [days, setDays] = React.useState<ScheduleDay[]>([]);
  const [source, setSource] = React.useState<"database" | "default">("default");
  const [updatedAt, setUpdatedAt] = React.useState<string | undefined>();
  const [updatedBy, setUpdatedBy] = React.useState<string | undefined>();
  const [activeDayIdx, setActiveDayIdx] = React.useState(0);
  const [activeSportName, setActiveSportName] = React.useState<string>("");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);

  const loadSchedule = React.useCallback(
    async (div: DivisionScope) => {
      setLoading(true);
      try {
        const token = await getToken();
        const res = await fetch(`/api/admin/schedule?division=${div}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load schedule");

        const loadedDays: ScheduleDay[] = data.days ?? [];
        setDays(loadedDays);
        setSource(data.source ?? "default");
        setUpdatedAt(data.updatedAt);
        setUpdatedBy(data.updatedBy);
        setActiveDayIdx(0);
        setDirty(false);

        const firstDaySports = loadedDays[0]?.sports ?? [];
        const firstAllowed =
          firstDaySports.find((s) => canAccessSport(currentAccess, s.name)) ??
          firstDaySports[0];
        setActiveSportName(firstAllowed?.name ?? "");
      } catch (err) {
        toast({
          title: "SCHEDULE LOAD ERROR",
          description: err instanceof Error ? err.message : "Failed to load",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    },
    [currentAccess, getToken, toast]
  );

  React.useEffect(() => {
    loadSchedule(division);
  }, [division, loadSchedule]);

  const activeDay = days[activeDayIdx];
  const visibleSports = (activeDay?.sports ?? []).filter((s) =>
    canAccessSport(currentAccess, s.name)
  );
  const activeSport =
    visibleSports.find((s) => s.name === activeSportName) ?? visibleSports[0];

  const updateCurrentSportMatches = (
    updater: (matches: ScheduleMatch[]) => ScheduleMatch[]
  ) => {
    if (!activeDay || !activeSport) return;
    setDays((prev) =>
      prev.map((d, idx) =>
        idx !== activeDayIdx
          ? d
          : {
              ...d,
              sports: d.sports.map((s) =>
                s.name !== activeSport.name
                  ? s
                  : { ...s, matches: updater(s.matches) }
              ),
            }
      )
    );
    setDirty(true);
  };

  const handleMatchField = (
    matchIdx: number,
    patch: Partial<ScheduleMatch>
  ) => {
    updateCurrentSportMatches((matches) =>
      matches.map((m, idx) => (idx === matchIdx ? { ...m, ...patch } : m))
    );
  };

  const handlePairingChange = (
    matchIdx: number,
    pairingIdx: number,
    label: string
  ) => {
    updateCurrentSportMatches((matches) =>
      matches.map((m, idx) =>
        idx !== matchIdx
          ? m
          : {
              ...m,
              pairings: m.pairings.map((p, pIdx) =>
                pIdx === pairingIdx ? { ...p, label } : p
              ),
            }
      )
    );
  };

  const handleAddPairing = (matchIdx: number) => {
    updateCurrentSportMatches((matches) =>
      matches.map((m, idx) =>
        idx !== matchIdx
          ? m
          : {
              ...m,
              pairings: [...m.pairings, { label: "Team A VS Team B" }],
            }
      )
    );
  };

  const handleRemovePairing = (matchIdx: number, pairingIdx: number) => {
    updateCurrentSportMatches((matches) =>
      matches.map((m, idx) =>
        idx !== matchIdx
          ? m
          : {
              ...m,
              pairings: m.pairings.filter((_, pIdx) => pIdx !== pairingIdx),
            }
      )
    );
  };

  const handleAddMatch = () => {
    updateCurrentSportMatches((matches) => [
      ...matches,
      {
        no: String(matches.length + 1),
        time: "10:00 AM – 11:00 AM",
        venue: "",
        status: "scheduled",
        pairings: [{ label: "Team A VS Team B" }],
      },
    ]);
  };

  const handleRemoveMatch = (matchIdx: number) => {
    updateCurrentSportMatches((matches) =>
      matches.filter((_, idx) => idx !== matchIdx)
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/schedule", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          division,
          action: "save",
          days,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save schedule");

      setDays(data.days ?? days);
      setSource("database");
      setUpdatedAt(data.updatedAt);
      setUpdatedBy(data.updatedBy);
      setDirty(false);
      toast({
        title: "SCHEDULE PUBLISHED",
        description: `Live ${division.toUpperCase()} schedule updated on the website.`,
      });
    } catch (err) {
      toast({
        title: "SAVE FAILED",
        description: err instanceof Error ? err.message : "Could not save",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (
      !window.confirm(
        `Reset the entire ${division.toUpperCase()} schedule back to the official default?`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/schedule", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          division,
          action: "reset",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not reset schedule");

      setDays(data.days ?? []);
      setSource("database");
      setUpdatedAt(data.updatedAt);
      setUpdatedBy(data.updatedBy);
      setDirty(false);
      toast({
        title: "SCHEDULE RESET",
        description: `${division.toUpperCase()} schedule restored to official default.`,
      });
    } catch (err) {
      toast({
        title: "RESET FAILED",
        description: err instanceof Error ? err.message : "Could not reset",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const canReset =
    currentAccess.isRoot || currentAccess.scope.sports.length === 0;

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/85 p-4 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          {(["boys", "girls"] as DivisionScope[])
            .filter((d) => canAccessDivision(currentAccess, d))
            .map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDivision(d)}
                className={`rounded-xl px-4 py-2 font-display text-sm uppercase tracking-wider transition ${
                  division === d
                    ? "bg-gradient-to-r from-fest-yellow to-fest-orange text-fest-ink shadow-sm"
                    : "border border-fest-border bg-white text-fest-label hover:text-fest-deep"
                }`}
              >
                {d} Division
              </button>
            ))}

          <span className="ml-2 rounded-full bg-slate-100 px-3 py-1 font-mono text-[11px] font-semibold text-slate-700">
            Source: {source === "database" ? "Live MongoDB" : "Official Default"}
          </span>
          {updatedAt && (
            <span className="text-xs text-fest-label">
              Updated {new Date(updatedAt).toLocaleString()}
              {updatedBy ? ` by ${updatedBy}` : ""}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadSchedule(division)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-fest-border bg-white px-3 py-2 text-xs font-semibold text-fest-deep hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Reload
          </button>

          {canReset && (
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Default
            </button>
          )}

          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2 font-display text-sm uppercase tracking-wider text-fest-ink shadow-md shadow-fest-orange/20 transition hover:brightness-105 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Publishing..." : dirty ? "Publish Changes *" : "Publish Schedule"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-white/80 bg-white/85 py-16 text-center text-sm text-fest-label">
          Loading {division} schedule...
        </div>
      ) : (
        <>
          {/* Day Tabs */}
          <div className="flex flex-wrap gap-2">
            {days.map((d, idx) => (
              <button
                key={d.day}
                type="button"
                onClick={() => {
                  setActiveDayIdx(idx);
                  const daySports = d.sports.filter((s) =>
                    canAccessSport(currentAccess, s.name)
                  );
                  if (!daySports.some((s) => s.name === activeSportName)) {
                    setActiveSportName(daySports[0]?.name ?? "");
                  }
                }}
                className={`rounded-xl border px-4 py-2 text-left transition ${
                  activeDayIdx === idx
                    ? "border-fest-orange bg-amber-50 text-fest-deep shadow-xs"
                    : "border-fest-border bg-white/80 text-fest-label hover:bg-white"
                }`}
              >
                <div className="font-display text-sm uppercase">{d.day}</div>
                <div className="font-mono text-[10px] opacity-80">
                  {d.date} · {d.label}
                </div>
              </button>
            ))}
          </div>

          {/* Sport Selector */}
          <div className="flex flex-wrap gap-2">
            {visibleSports.map((sport) => {
              const active = activeSport?.name === sport.name;
              return (
                <button
                  key={sport.name}
                  type="button"
                  onClick={() => setActiveSportName(sport.name)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold uppercase transition ${
                    active
                      ? "border-fest-orange bg-fest-orange text-white shadow-xs"
                      : "border-fest-border bg-white/85 text-fest-deep hover:border-fest-orange/50"
                  }`}
                >
                  <span>{sport.emoji}</span>
                  <span>{sport.name}</span>
                  <span className="rounded-full bg-black/10 px-1.5 py-0.2 text-[10px]">
                    {sport.matches.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Match Editor */}
          {activeSport ? (
            <div className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm backdrop-blur-md">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-fest-orange" />
                  <h3 className="font-display text-xl uppercase tracking-wide text-fest-deep">
                    {activeSport.emoji} {activeSport.name} — {activeDay?.day}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleAddMatch}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-fest-orange/40 bg-amber-50 px-3 py-1.5 text-xs font-bold text-fest-orange hover:bg-amber-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Match
                </button>
              </div>

              {activeSport.matches.length === 0 ? (
                <div className="rounded-xl border border-dashed border-fest-border py-10 text-center text-sm text-fest-label">
                  No matches scheduled for {activeSport.name} on {activeDay?.day}.
                </div>
              ) : (
                <div className="space-y-4">
                  {activeSport.matches.map((match, mIdx) => (
                    <div
                      key={`${match.no}-${mIdx}`}
                      className="rounded-xl border border-fest-border bg-white p-4 shadow-2xs"
                    >
                      <div className="grid gap-3 md:grid-cols-[90px_1fr_1fr_160px_auto]">
                        <div>
                          <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                            Match #
                          </label>
                          <input
                            type="text"
                            value={match.no}
                            onChange={(e) =>
                              handleMatchField(mIdx, { no: e.target.value })
                            }
                            className="w-full rounded-lg border border-fest-border px-2.5 py-1.5 text-sm font-semibold outline-none focus:border-fest-orange"
                          />
                        </div>

                        <div>
                          <label className="mb-1 flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-fest-label">
                            <Clock className="h-3 w-3" /> Time Slot
                          </label>
                          <input
                            type="text"
                            value={match.time}
                            onChange={(e) =>
                              handleMatchField(mIdx, { time: e.target.value })
                            }
                            className="w-full rounded-lg border border-fest-border px-2.5 py-1.5 text-sm outline-none focus:border-fest-orange"
                          />
                        </div>

                        <div>
                          <label className="mb-1 flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-fest-label">
                            <MapPin className="h-3 w-3" /> Venue / Court (Optional)
                          </label>
                          <input
                            type="text"
                            value={match.venue ?? ""}
                            placeholder="e.g. Court 1 / Main Ground"
                            onChange={(e) =>
                              handleMatchField(mIdx, { venue: e.target.value })
                            }
                            className="w-full rounded-lg border border-fest-border px-2.5 py-1.5 text-sm outline-none focus:border-fest-orange"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-fest-label">
                            Status
                          </label>
                          <select
                            value={match.status ?? "scheduled"}
                            onChange={(e) =>
                              handleMatchField(mIdx, {
                                status: e.target.value as MatchStatus,
                              })
                            }
                            className="w-full rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-fest-orange"
                          >
                            {MATCH_STATUSES.map((st) => (
                              <option key={st.value} value={st.value}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveMatch(mIdx)}
                            title="Delete match"
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>

                      {/* Pairings */}
                      <div className="mt-3 border-t border-slate-100 pt-3">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="font-mono text-[10px] font-bold uppercase text-fest-label">
                            Pairings / Fixtures
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAddPairing(mIdx)}
                            className="text-xs font-semibold text-fest-orange hover:underline"
                          >
                            + Add Pairing
                          </button>
                        </div>
                        <div className="grid gap-2 md:grid-cols-2">
                          {match.pairings.map((pairing, pIdx) => (
                            <div key={pIdx} className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={pairing.label}
                                onChange={(e) =>
                                  handlePairingChange(mIdx, pIdx, e.target.value)
                                }
                                placeholder="Team A VS Team B"
                                className="w-full rounded-lg border border-fest-border px-2.5 py-1.5 text-sm outline-none focus:border-fest-orange"
                              />
                              {match.pairings.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemovePairing(mIdx, pIdx)}
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-fest-border bg-white/70 py-12 text-center text-sm text-fest-label">
              No sports available in your assigned scope for this day.
            </div>
          )}
        </>
      )}
    </div>
  );
}
