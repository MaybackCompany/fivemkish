"use client";

import { useEffect, useState } from "react";
import { Server, Code, Target, Pencil, Check, X } from "lucide-react";
import { normalizePath, type UserPath } from "@/lib/user-path";

type PathValue = UserPath;

interface Profile {
  displayName: string;
  selectedPath: PathValue | null;
}

const PATH_META: Record<PathValue, { label: string; icon: React.ReactNode; outcome: string }> = {
  server_owner: {
    label: "Server Creator",
    icon: <Server className="h-5 w-5" />,
    outcome: "Launch and grow your FiveM server",
  },
  developer: {
    label: "Script Creator",
    icon: <Code className="h-5 w-5" />,
    outcome: "Build, ship, and monetize FiveM scripts on Tebex",
  },
};

export function JourneyCard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [goal, setGoal] = useState<string>("");
  const [editingPath, setEditingPath] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [draftPath, setDraftPath] = useState<PathValue | null>(null);
  const [draftGoal, setDraftGoal] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/user/profile").then((r) => r.json()),
      fetch("/api/user/goal").then((r) => r.json()),
    ])
      .then(([p, g]) => {
        const raw = p.profile?.selectedPath;
        const normalized: PathValue | null =
          typeof raw === "string" ? normalizePath(raw) : null;
        setProfile(
          p.profile ? { ...p.profile, selectedPath: normalized } : null,
        );
        setGoal(g.ninetyDayGoal ?? "");
        setDraftPath(normalized);
        setDraftGoal(g.ninetyDayGoal ?? "");
      })
      .catch(() => setError("Could not load your journey"));
  }, []);

  async function savePath() {
    if (!draftPath || draftPath === profile?.selectedPath) {
      setEditingPath(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/user/path", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: draftPath }),
      });
      if (!res.ok) throw new Error("Save failed");
      setProfile((p) => (p ? { ...p, selectedPath: draftPath } : p));
      setEditingPath(false);
    } catch {
      setError("Could not save your path");
    } finally {
      setSaving(false);
    }
  }

  async function saveGoal() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/user/goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: draftGoal.trim() || null }),
      });
      if (!res.ok) throw new Error("Save failed");
      setGoal(draftGoal.trim());
      setEditingGoal(false);
    } catch {
      setError("Could not save your goal");
    } finally {
      setSaving(false);
    }
  }

  if (!profile) return null;

  const pathMeta = profile.selectedPath ? PATH_META[profile.selectedPath] : null;

  return (
    <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5 mb-4">
      <h2 className="text-sm font-semibold font-display text-foreground mb-4">Your Journey</h2>

      {/* Path */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] font-mono uppercase tracking-wide text-muted-foreground">Your path</p>
          {!editingPath && (
            <button
              type="button"
              onClick={() => setEditingPath(true)}
              className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-[var(--r-ctl)] px-1"
            >
              <Pencil className="h-3 w-3" /> Change
            </button>
          )}
        </div>
        {editingPath ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PATH_META) as PathValue[]).map((p) => {
                const meta = PATH_META[p];
                const active = draftPath === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDraftPath(p)}
                    className={`p-3 rounded-[var(--r-ctl)] border-2 text-left transition-colors ${
                      active ? "border-accent bg-accent/5" : "border-border hover:border-accent/50"
                    }`}
                  >
                    <span className="block text-accent mb-1">{meta.icon}</span>
                    <span className="text-xs font-semibold">{meta.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2 justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  setDraftPath(profile.selectedPath);
                  setEditingPath(false);
                }}
                className="text-xs text-muted-foreground hover:text-foreground rounded-[var(--r-ctl)] px-2 py-1 inline-flex items-center gap-1"
              >
                <X className="h-3 w-3" /> Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={savePath}
                className="text-xs bg-accent text-accent-foreground rounded-[var(--r-ctl)] px-3 py-1 inline-flex items-center gap-1 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Check className="h-3 w-3" /> Save
              </button>
            </div>
          </div>
        ) : pathMeta ? (
          <div className="flex items-center gap-3 rounded-[var(--r-ctl)] bg-accent/5 border border-accent/20 p-3">
            <span className="text-accent">{pathMeta.icon}</span>
            <div>
              <p className="text-sm font-semibold text-foreground">{pathMeta.label}</p>
              <p className="text-[13px] leading-relaxed text-muted-foreground">{pathMeta.outcome}</p>
            </div>
          </div>
        ) : (
          <p className="text-[13px] leading-relaxed text-muted-foreground">No path selected. Choose one to unlock tailored recommendations.</p>
        )}
      </div>

      {/* 90-day goal */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] font-mono uppercase tracking-wide text-muted-foreground">Your 90-day goal</p>
          {!editingGoal && (
            <button
              type="button"
              onClick={() => setEditingGoal(true)}
              className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-[var(--r-ctl)] px-1"
            >
              <Pencil className="h-3 w-3" /> {goal ? "Edit" : "Set goal"}
            </button>
          )}
        </div>
        {editingGoal ? (
          <div className="space-y-2">
            {/* 191 = ninetyDayGoal DB column cap (VARCHAR(191)); longer values
                made PUT /api/user/goal 500 with P2000. Keep in sync with
                MAX_GOAL_LEN in that route. */}
            <textarea
              value={draftGoal}
              onChange={(e) => setDraftGoal(e.target.value.slice(0, 191))}
              rows={3}
              placeholder="Be specific. 'Launch a roleplay server with 30 active players' beats 'grow my server'."
              className="w-full resize-none rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground/60 tabular-nums">{draftGoal.length}/191</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftGoal(goal);
                    setEditingGoal(false);
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground rounded-[var(--r-ctl)] px-2 py-1 inline-flex items-center gap-1"
                >
                  <X className="h-3 w-3" /> Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveGoal}
                  className="text-xs bg-accent text-accent-foreground rounded-[var(--r-ctl)] px-3 py-1 inline-flex items-center gap-1 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Check className="h-3 w-3" /> Save
                </button>
              </div>
            </div>
          </div>
        ) : goal ? (
          <div className="flex items-start gap-3 rounded-[var(--r-ctl)] bg-accent/5 border border-accent/20 p-3">
            <Target className="h-5 w-5 text-accent shrink-0 mt-0.5" />
            <p className="text-[13px] text-foreground leading-relaxed">{goal}</p>
          </div>
        ) : (
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            No goal set. Specific goals help us point you at the right courses and calls.
          </p>
        )}
      </div>

      {error && <p className="text-xs text-destructive mt-3" role="alert">{error}</p>}
    </div>
  );
}

