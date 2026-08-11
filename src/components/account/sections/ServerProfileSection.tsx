"use client";

import { useEffect, useState } from "react";
import { Check, Server } from "lucide-react";
import { LoadingState } from "@/components/ui/LoadingState";

// Customer-editable FiveM server profile. One concern: the member's server
// context (name, stage, type, goals, blockers, links) + a short bio. Saves to
// /api/user/server-profile. Premium grouped layout, clear save state.

interface ServerProfile {
  bio: string;
  serverName: string;
  serverStage: string;
  serverType: string;
  discordUrl: string;
  websiteUrl: string;
  storeUrl: string;
  goals: string;
  blockers: string;
}

const EMPTY: ServerProfile = {
  bio: "", serverName: "", serverStage: "", serverType: "",
  discordUrl: "", websiteUrl: "", storeUrl: "", goals: "", blockers: "",
};

const STAGES = [
  { v: "", label: "Not set" },
  { v: "idea", label: "Just an idea" },
  { v: "mid_build", label: "Mid-build" },
  { v: "live", label: "Live" },
  { v: "scaling", label: "Scaling" },
  { v: "relaunch", label: "Relaunching" },
  { v: "rescue", label: "Needs rescue" },
];
const TYPES = [
  { v: "", label: "Not set" },
  { v: "serious_rp", label: "Serious RP" },
  { v: "economy", label: "Economy" },
  { v: "custom_framework", label: "Custom framework" },
  { v: "casual_rp", label: "Casual RP" },
  { v: "other", label: "Other" },
];

const FILLABLE: (keyof ServerProfile)[] = [
  "serverName", "serverStage", "serverType", "bio", "goals", "blockers", "discordUrl", "websiteUrl", "storeUrl",
];

export function ServerProfileSection() {
  const [profile, setProfile] = useState<ServerProfile | null>(null);
  const [draft, setDraft] = useState<ServerProfile>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/user/server-profile")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { profile: ServerProfile | null }) => {
        if (cancelled) return;
        const p = { ...EMPTY, ...(d.profile ?? {}) };
        setProfile(p);
        setDraft(p);
      })
      .catch(() => !cancelled && setError("Could not load your server profile."));
    return () => { cancelled = true; };
  }, []);

  const dirty = profile ? JSON.stringify(profile) !== JSON.stringify(draft) : false;
  const filled = FILLABLE.filter((k) => draft[k].trim().length > 0).length;
  const completeness = Math.round((filled / FILLABLE.length) * 100);

  const set = (k: keyof ServerProfile, v: string) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setSaved(false);
  };

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/user/server-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error();
      const d = (await res.json()) as { profile: ServerProfile };
      const p = { ...EMPTY, ...d.profile };
      setProfile(p);
      setDraft(p);
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch {
      setError("Save failed. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!profile && !error) {
    return (
      <section id="server-profile" className="scroll-mt-24">
        <LoadingState label="Loading your server profile..." />
      </section>
    );
  }

  const fieldCls =
    "h-10 w-full rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-accent";
  const areaCls =
    "w-full rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-accent";

  return (
    <section id="server-profile" className="scroll-mt-24 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <Server className="h-5 w-5 text-accent" aria-hidden="true" /> Your server
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            Tell us about your FiveM server so coaching and support fit what you are actually building.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs tabular-nums text-muted-foreground">{completeness}% complete</p>
          <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${completeness}%` }} />
          </div>
        </div>
      </header>

      <div className="space-y-5 rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Server name</span>
            <input className={fieldCls} value={draft.serverName} onChange={(e) => set("serverName", e.target.value)} placeholder="Los Santos Roleplay" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Stage</span>
              <select className={fieldCls} value={draft.serverStage} onChange={(e) => set("serverStage", e.target.value)}>
                {STAGES.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">Type</span>
              <select className={fieldCls} value={draft.serverType} onChange={(e) => set("serverType", e.target.value)}>
                {TYPES.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
              </select>
            </label>
          </div>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">About you / your project</span>
          <textarea className={areaCls} rows={2} value={draft.bio} onChange={(e) => set("bio", e.target.value)} placeholder="Who you are and what you are building." />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Goals</span>
            <textarea className={areaCls} rows={3} value={draft.goals} onChange={(e) => set("goals", e.target.value)} placeholder="What you want to achieve next." />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Current blockers</span>
            <textarea className={areaCls} rows={3} value={draft.blockers} onChange={(e) => set("blockers", e.target.value)} placeholder="What is stopping progress right now." />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Discord</span>
            <input className={fieldCls} value={draft.discordUrl} onChange={(e) => set("discordUrl", e.target.value)} placeholder="discord.gg/..." />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Website</span>
            <input className={fieldCls} value={draft.websiteUrl} onChange={(e) => set("websiteUrl", e.target.value)} placeholder="yourserver.com" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Store</span>
            <input className={fieldCls} value={draft.storeUrl} onChange={(e) => set("storeUrl", e.target.value)} placeholder="tebex / store link" />
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
          {error && <span className="mr-auto text-xs text-destructive" role="alert">{error}</span>}
          {saved && (
            <span className="mr-auto inline-flex items-center gap-1.5 text-xs font-medium text-success">
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> Saved
            </span>
          )}
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saving}
            className="rounded-[var(--r-ctl)] bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save server profile"}
          </button>
        </div>
      </div>
    </section>
  );
}

