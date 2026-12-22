"use client";

import * as React from "react";
import {
  UserPlus,
  ShieldCheck,
  ShieldOff,
  Trash2,
  RefreshCw,
  Edit3,
  Search,
  Check,
  RotateCcw,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  ADMIN_PERMISSION_INFO,
  ADMIN_ROLE_PRESETS,
  ALL_ADMIN_PERMISSIONS,
  SCHEDULE_ALL_SPORTS,
  type AdminAccessEntry,
  type AdminAccessProfile,
  type AdminPermission,
  type AdminRolePreset,
  type DivisionScope,
} from "@/lib/admin-access";

interface AccessControlPanelProps {
  getToken: () => Promise<string>;
  currentAccess: AdminAccessProfile;
}

export function AccessControlPanel({
  getToken,
  currentAccess,
}: AccessControlPanelProps) {
  const { toast } = useToast();
  const [entries, setEntries] = React.useState<AdminAccessEntry[]>([]);
  const [rootCount, setRootCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "revoked">("all");

  // Form state
  const [editingEmail, setEditingEmail] = React.useState<string | null>(null);
  const [bulkMode, setBulkMode] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [bulkEmailsText, setBulkEmailsText] = React.useState("");
  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState<AdminRolePreset>("schedule_manager");
  const [permissions, setPermissions] = React.useState<AdminPermission[]>([
    ...ADMIN_ROLE_PRESETS.schedule_manager.permissions,
  ]);
  const [genders, setGenders] = React.useState<DivisionScope[]>([]);
  const [sports, setSports] = React.useState<string[]>([]);

  const parsedBulkEmails = React.useMemo(() => {
    const tokens = bulkEmailsText
      .split(/[\s,;]+/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const valid: string[] = [];
    const invalid: string[] = [];
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const seen = new Set<string>();
    for (const token of tokens) {
      if (emailRe.test(token)) {
        if (!seen.has(token)) {
          seen.add(token);
          valid.push(token);
        }
      } else {
        invalid.push(token);
      }
    }
    return { valid, invalid };
  }, [bulkEmailsText]);

  const loadEntries = React.useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/access", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load access list");
      setEntries(data.entries ?? []);
      setRootCount(data.rootCount ?? 0);
    } catch (err) {
      toast({
        title: "ACCESS LIST ERROR",
        description: err instanceof Error ? err.message : "Failed to load",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [getToken, toast]);

  React.useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const resetForm = () => {
    setEditingEmail(null);
    setEmail("");
    setBulkEmailsText("");
    setName("");
    setRole("schedule_manager");
    setPermissions([...ADMIN_ROLE_PRESETS.schedule_manager.permissions]);
    setGenders([]);
    setSports([]);
  };

  const handleRoleChange = (nextRole: AdminRolePreset) => {
    setRole(nextRole);
    if (nextRole !== "custom") {
      setPermissions([...ADMIN_ROLE_PRESETS[nextRole].permissions]);
    }
  };

  const togglePermission = (perm: AdminPermission) => {
    setRole("custom");
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const toggleGender = (g: DivisionScope) => {
    setGenders((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  };

  const toggleSport = (sport: string) => {
    setSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isBulk = !editingEmail && bulkMode;
    if (isBulk) {
      if (parsedBulkEmails.valid.length === 0) {
        toast({
          title: "NO VALID EMAILS",
          description: "Paste at least one valid email address.",
          variant: "destructive",
        });
        return;
      }
      if (parsedBulkEmails.invalid.length > 0) {
        toast({
          title: "INVALID EMAILS FOUND",
          description: `Fix or remove: ${parsedBulkEmails.invalid.slice(0, 3).join(", ")}`,
          variant: "destructive",
        });
        return;
      }
    } else if (!email.trim()) {
      return;
    }

    if (permissions.length === 0) {
      toast({
        title: "SELECT PERMISSIONS",
        description: "Choose at least one permission for this user.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const token = await getToken();
      const method = editingEmail ? "PATCH" : "POST";
      const payload = editingEmail
        ? {
            email: editingEmail,
            action: "update",
            name: name.trim(),
            role,
            permissions,
            scope: { genders, sports },
          }
        : isBulk
          ? {
              emails: parsedBulkEmails.valid,
              name: name.trim(),
              role,
              permissions,
              scope: { genders, sports },
            }
          : {
              email: email.trim(),
              name: name.trim(),
              role,
              permissions,
              scope: { genders, sports },
            };

      const res = await fetch("/api/admin/access", {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save access");

      toast({
        title: editingEmail
          ? "ACCESS UPDATED"
          : isBulk
            ? `ACCESS GRANTED (${parsedBulkEmails.valid.length})`
            : "ACCESS GRANTED",
        description: isBulk
          ? `${parsedBulkEmails.valid.length} members now have ${ADMIN_ROLE_PRESETS[role].label} access.`
          : `${email.trim().toLowerCase()} now has ${ADMIN_ROLE_PRESETS[role].label} access.`,
      });
      resetForm();
      await loadEntries();
    } catch (err) {
      toast({
        title: "SAVE FAILED",
        description: err instanceof Error ? err.message : "Could not save access",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (
    targetEmail: string,
    action: "revoke" | "restore" | "delete"
  ) => {
    try {
      const token = await getToken();
      const res = await fetch("/api/admin/access", {
        method: action === "delete" ? "DELETE" : "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          action === "delete" ? { email: targetEmail } : { email: targetEmail, action }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      toast({
        title:
          action === "revoke"
            ? "ACCESS REVOKED"
            : action === "restore"
              ? "ACCESS RESTORED"
              : "ENTRY REMOVED",
        description: `${targetEmail} updated.`,
      });
      await loadEntries();
    } catch (err) {
      toast({
        title: "ACTION FAILED",
        description: err instanceof Error ? err.message : "Please try again",
        variant: "destructive",
      });
    }
  };

  const startEdit = (entry: AdminAccessEntry) => {
    setEditingEmail(entry.email);
    setEmail(entry.email);
    setName(entry.name || "");
    setRole(entry.role);
    setPermissions([...entry.permissions]);
    setGenders([...(entry.scope?.genders ?? [])]);
    setSports([...(entry.scope?.sports ?? [])]);
  };

  const filtered = entries.filter((entry) => {
    if (statusFilter !== "all" && entry.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      entry.email.toLowerCase().includes(q) ||
      (entry.name || "").toLowerCase().includes(q) ||
      entry.role.toLowerCase().includes(q)
    );
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
      {/* Left: Grant / Edit Access Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm backdrop-blur-md"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-fest-orange" />
            <h2 className="font-display text-xl uppercase tracking-wide text-fest-deep">
              {editingEmail ? "Edit Member Access" : "Grant Access"}
            </h2>
          </div>
          {editingEmail && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-fest-orange hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
                {!editingEmail && bulkMode
                  ? "Bulk Google / Login Emails *"
                  : "Google / Login Email *"}
              </label>
              {!editingEmail && (
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setBulkMode(false)}
                    className={`rounded-md px-2 py-0.5 transition ${
                      !bulkMode ? "bg-white text-black shadow-xs" : "text-slate-600"
                    }`}
                  >
                    Single
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkMode(true)}
                    className={`rounded-md px-2 py-0.5 transition ${
                      bulkMode ? "bg-white text-black shadow-xs" : "text-slate-600"
                    }`}
                  >
                    Bulk
                  </button>
                </div>
              )}
            </div>

            {!editingEmail && bulkMode ? (
              <div>
                <textarea
                  rows={4}
                  required
                  value={bulkEmailsText}
                  onChange={(e) => setBulkEmailsText(e.target.value)}
                  placeholder={"Paste emails separated by commas, spaces, or new lines\nvolunteer1@gmail.com\nvolunteer2@gmail.com"}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-slate-400 outline-none focus:border-fest-orange"
                />
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold text-emerald-700">
                    {parsedBulkEmails.valid.length} valid email
                    {parsedBulkEmails.valid.length === 1 ? "" : "s"}
                  </span>
                  {parsedBulkEmails.invalid.length > 0 && (
                    <span className="font-semibold text-red-600">
                      · {parsedBulkEmails.invalid.length} invalid (
                      {parsedBulkEmails.invalid.slice(0, 2).join(", ")})
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <input
                type="email"
                required
                disabled={Boolean(editingEmail)}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="coordinator@gmail.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-slate-400 outline-none focus:border-fest-orange disabled:bg-slate-100"
              />
            )}
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
              Person Name (Optional)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Het Shah (Cricket Lead)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-black placeholder:text-slate-400 outline-none focus:border-fest-orange"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
              Role Preset
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ADMIN_ROLE_PRESETS) as AdminRolePreset[]).map((presetKey) => {
                const active = role === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => handleRoleChange(presetKey)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? "border-fest-orange bg-amber-50 text-fest-deep shadow-xs"
                        : "border-fest-border bg-white text-fest-label hover:border-fest-orange/40"
                    }`}
                  >
                    {ADMIN_ROLE_PRESETS[presetKey].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
              Granular Permissions
            </label>
            <div className="space-y-1.5">
              {ALL_ADMIN_PERMISSIONS.map((perm) => {
                const checked = permissions.includes(perm);
                return (
                  <button
                    key={perm}
                    type="button"
                    onClick={() => togglePermission(perm)}
                    className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                      checked
                        ? "border-emerald-300 bg-emerald-50/70"
                        : "border-fest-border bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <span>
                      <span className="block text-xs font-bold text-fest-deep">
                        {ADMIN_PERMISSION_INFO[perm].label}
                      </span>
                      <span className="block text-[11px] text-fest-label">
                        {ADMIN_PERMISSION_INFO[perm].description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
              Division Scope (Leave empty for All)
            </label>
            <div className="flex gap-2">
              {(["boys", "girls"] as DivisionScope[]).map((g) => {
                const active = genders.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGender(g)}
                    className={`flex-1 rounded-xl border px-3 py-1.5 text-xs font-bold uppercase transition ${
                      active
                        ? "border-fest-orange bg-amber-50 text-fest-orange"
                        : "border-fest-border bg-white text-fest-label"
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="font-mono text-[11px] font-bold uppercase tracking-wider text-fest-label">
                Sport Scope (Empty = All Sports)
              </label>
              {sports.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSports([])}
                  className="text-[11px] font-semibold text-fest-orange hover:underline"
                >
                  Clear ({sports.length})
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SCHEDULE_ALL_SPORTS.map((sport) => {
                const active = sports.includes(sport);
                return (
                  <button
                    key={sport}
                    type="button"
                    onClick={() => toggleSport(sport)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold uppercase transition ${
                      active
                        ? "border-fest-orange bg-fest-orange text-white"
                        : "border-fest-border bg-white text-fest-label hover:border-fest-orange/40"
                    }`}
                  >
                    {sport}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-gradient-to-r from-fest-yellow to-fest-orange px-4 py-2.5 font-display text-sm uppercase tracking-wider text-fest-ink shadow-md shadow-fest-orange/20 transition hover:brightness-105 disabled:opacity-60"
          >
            {saving
              ? "Saving..."
              : editingEmail
                ? "Save Access Changes"
                : "Grant Dashboard Access"}
          </button>
        </div>
      </form>

      {/* Right: Access Roster */}
      <div className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm backdrop-blur-md">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl uppercase tracking-wide text-fest-deep">
              Team Access Roster
            </h2>
            <p className="text-xs text-fest-label">
              {rootCount} root super-admin{rootCount === 1 ? "" : "s"} configured in{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">
                ADMIN_FIREBASE_UIDS
              </code>{" "}
              · {entries.filter((e) => e.status === "active").length} active granted member(s)
            </p>
          </div>
          <button
            type="button"
            onClick={loadEntries}
            className="inline-flex items-center gap-1.5 rounded-xl border border-fest-border bg-white px-3 py-1.5 text-xs font-semibold text-fest-deep hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-fest-label" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by email, name, or role..."
              className="w-full rounded-xl border border-fest-border bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-fest-orange"
            />
          </div>
          {(["all", "active", "revoked"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl border px-3 py-2 text-xs font-bold uppercase ${
                statusFilter === tab
                  ? "border-fest-orange bg-amber-50 text-fest-orange"
                  : "border-fest-border bg-white text-fest-label"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-fest-label">
            Loading access roster...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-fest-border py-12 text-center text-sm text-fest-label">
            No granted access entries match your filter yet. Use the form on the left to add team members.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((entry) => {
              const isSelf =
                entry.email.toLowerCase() === currentAccess.email.toLowerCase() &&
                !currentAccess.isRoot;
              const isRevoked = entry.status === "revoked";
              return (
                <div
                  key={entry.email}
                  className={`rounded-xl border p-4 transition ${
                    isRevoked
                      ? "border-rose-200 bg-rose-50/40 opacity-80"
                      : "border-fest-border bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-fest-deep">
                          {entry.name || entry.email}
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
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                          {ADMIN_ROLE_PRESETS[entry.role]?.label ?? entry.role}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-fest-label">{entry.email}</div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {entry.permissions.map((perm) => (
                          <span
                            key={perm}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {ADMIN_PERMISSION_INFO[perm]?.label ?? perm}
                          </span>
                        ))}
                      </div>

                      {(entry.scope.genders.length > 0 || entry.scope.sports.length > 0) && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-amber-800">
                          {entry.scope.genders.length > 0 && (
                            <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold uppercase">
                              Divisions: {entry.scope.genders.join(", ")}
                            </span>
                          )}
                          {entry.scope.sports.length > 0 && (
                            <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold uppercase">
                              Sports: {entry.scope.sports.join(", ")}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(entry)}
                        className="inline-flex items-center gap-1 rounded-lg border border-fest-border bg-white px-2.5 py-1.5 text-xs font-semibold text-fest-deep hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      {isRevoked ? (
                        <button
                          type="button"
                          onClick={() => handleAction(entry.email, "restore")}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleAction(entry.email, "revoke")}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                        >
                          <ShieldOff className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleAction(entry.email, "delete")}
                        title="Remove entry permanently"
                        className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-600 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
