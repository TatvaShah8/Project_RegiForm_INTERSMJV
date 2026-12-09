"use client";

import * as React from "react";
import Link from "next/link";
import {
  Utensils,
  UserPlus,
  ShieldCheck,
  ShieldOff,
  Trash2,
  RotateCcw,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { AdminAccessEntry, AdminAccessProfile } from "@/lib/admin-access";

interface FoodAccessPanelProps {
  getToken: () => Promise<string>;
  currentAccess: AdminAccessProfile;
}

export function FoodAccessPanel({
  getToken,
  currentAccess,
}: FoodAccessPanelProps) {
  const { toast } = useToast();
  const [entries, setEntries] = React.useState<AdminAccessEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [email, setEmail] = React.useState("");
  const [name, setName] = React.useState("");
  const [level, setLevel] = React.useState<"main" | "volunteer">("volunteer");

  const loadFoodCoordinators = React.useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/access", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load access list");
      const all: AdminAccessEntry[] = data.entries ?? [];
      setEntries(
        all.filter(
          (e) =>
            e.permissions.includes("food_main") ||
            e.permissions.includes("food_volunteer")
        )
      );
    } catch (err) {
      toast({
        title: "FOOD ACCESS ERROR",
        description: err instanceof Error ? err.message : "Failed to load",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [getToken, toast]);

  React.useEffect(() => {
    loadFoodCoordinators();
  }, [loadFoodCoordinators]);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSaving(true);
    try {
      const token = await getToken();
      const role =
        level === "main"
          ? "food_main_coordinator"
          : "food_volunteer_coordinator";
      const permissions =
        level === "main" ? ["food_main", "food_volunteer"] : ["food_volunteer"];

      const res = await fetch("/api/admin/access", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim(),
          role,
          permissions,
          scope: { genders: [], sports: [] },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not grant food access");

      toast({
        title: "FOOD ACCESS GRANTED",
        description: `${email.trim().toLowerCase()} added as ${
          level === "main"
            ? "Main Food Coordinator"
            : "Volunteer Food Coordinator"
        }.`,
      });
      setEmail("");
      setName("");
      await loadFoodCoordinators();
    } catch (err) {
      toast({
        title: "GRANT FAILED",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (
    targetEmail: string,
    payload: Record<string, unknown>,
    successTitle: string
  ) => {
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/access", {
        method: payload.action === "delete" ? "DELETE" : "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: targetEmail, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      toast({ title: successTitle, description: targetEmail });
      await loadFoodCoordinators();
    } catch (err) {
      toast({
        title: "ACTION FAILED",
        description: err instanceof Error ? err.message : "Failed",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/85 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <Utensils className="h-5 w-5 text-fest-orange" />
          <div>
            <h2 className="font-display text-lg uppercase text-fest-deep">
              Food Coordinators Control
            </h2>
            <p className="text-xs text-fest-label">
              Manage <strong>Main</strong> (Edit Menu + Scan) and{" "}
              <strong>Volunteer</strong> (Scan Only) access here, or in{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">
                src/lib/food-access-config.ts
              </code>
              .
            </p>
          </div>
        </div>
        <Link
          href="/fd-5e8c-2a4f-food-counter-91mR4"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-xl bg-fest-deep px-3.5 py-2 font-display text-xs uppercase tracking-wider text-fest-yellow"
        >
          Open Food Dashboard <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* Add Food Coordinator */}
        <form
          onSubmit={handleGrant}
          className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-fest-orange" />
            <h3 className="font-display text-lg uppercase text-fest-deep">
              Add Food Coordinator
            </h3>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-fest-label">
                Google / Login Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="volunteer@gmail.com"
                className="w-full rounded-xl border border-fest-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-fest-orange"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-bold uppercase text-fest-label">
                Name (Optional)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Meet Shah"
                className="w-full rounded-xl border border-fest-border bg-white px-3.5 py-2 text-sm outline-none focus:border-fest-orange"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-bold uppercase text-fest-label">
                Coordinator Level
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLevel("main")}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    level === "main"
                      ? "border-fest-orange bg-amber-50 text-fest-deep"
                      : "border-fest-border bg-white text-fest-label"
                  }`}
                >
                  <div className="text-xs font-bold">Main Coordinator</div>
                  <div className="text-[10px] opacity-80">
                    Edit Menu + Scan Passes
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setLevel("volunteer")}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    level === "volunteer"
                      ? "border-fest-orange bg-amber-50 text-fest-deep"
                      : "border-fest-border bg-white text-fest-label"
                  }`}
                >
                  <div className="text-xs font-bold">Volunteer</div>
                  <div className="text-[10px] opacity-80">Scan Passes Only</div>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2.5 font-display text-sm uppercase tracking-wider text-fest-ink shadow-md"
            >
              {saving ? "Saving..." : "Grant Food Access"}
            </button>
          </div>
        </form>

        {/* Roster */}
        <div className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg uppercase text-fest-deep">
              Food Coordinator Roster ({entries.length})
            </h3>
            <button
              type="button"
              onClick={loadFoodCoordinators}
              className="inline-flex items-center gap-1 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-fest-label">
              Loading food coordinators...
            </p>
          ) : entries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-fest-border py-10 text-center text-sm text-fest-label">
              No dashboard-granted food coordinators yet. Add one on the left or in{" "}
              <code>food-access-config.ts</code>.
            </p>
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => {
                const isMain = entry.permissions.includes("food_main");
                const isRevoked = entry.status === "revoked";
                const isSelf =
                  entry.email.toLowerCase() ===
                    currentAccess.email.toLowerCase() && !currentAccess.isRoot;

                return (
                  <div
                    key={entry.email}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      isRevoked
                        ? "border-rose-200 bg-rose-50/40 opacity-80"
                        : "border-fest-border bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-fest-deep">
                          {entry.name || entry.email}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isMain
                              ? "bg-amber-100 text-amber-800"
                              : "bg-sky-100 text-sky-800"
                          }`}
                        >
                          {isMain ? "Main (Menu + Scan)" : "Volunteer (Scan Only)"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isRevoked
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {isRevoked ? (
                            <ShieldOff className="h-3 w-3" />
                          ) : (
                            <ShieldCheck className="h-3 w-3" />
                          )}
                          {entry.status}
                        </span>
                      </div>
                      <div className="text-xs text-fest-label">{entry.email}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdate(
                            entry.email,
                            {
                              action: "update",
                              role: isMain
                                ? "food_volunteer_coordinator"
                                : "food_main_coordinator",
                              permissions: isMain
                                ? ["food_volunteer"]
                                : ["food_main", "food_volunteer"],
                            },
                            "LEVEL UPDATED"
                          )
                        }
                        className="rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep hover:bg-slate-50"
                      >
                        Switch to {isMain ? "Volunteer" : "Main"}
                      </button>

                      {isRevoked ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdate(
                              entry.email,
                              { action: "restore" },
                              "ACCESS RESTORED"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() =>
                            handleUpdate(
                              entry.email,
                              { action: "revoke" },
                              "ACCESS REVOKED"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-40"
                        >
                          <ShieldOff className="h-3.5 w-3.5" /> Revoke
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() =>
                          handleUpdate(
                            entry.email,
                            { action: "delete" },
                            "ENTRY REMOVED"
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-rose-600 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
