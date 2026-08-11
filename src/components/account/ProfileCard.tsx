"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Pencil, Check, X } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

interface Profile {
  displayName: string;
  avatar: string | null;
  email: string | null;
  discordId: string;
}

export function ProfileCard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/user/profile")
      .then((r) => r.json())
      .then((d) => {
        setProfile(d.profile ?? null);
        setDraft(d.profile?.displayName ?? "");
      })
      .catch(() => setError("Could not load your profile"));
  }, []);

  async function save() {
    const next = draft.trim();
    if (!next || next.length < 2 || next.length > 50) {
      setError("Display name must be 2-50 characters");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: next }),
      });
      if (!res.ok) throw new Error("Save failed");
      setProfile((p) => (p ? { ...p, displayName: next } : p));
      setEditing(false);
    } catch {
      setError("Could not save your name");
    } finally {
      setSaving(false);
    }
  }

  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function uploadAvatar(file: File) {
    setUploading(true);
    setError(null);
    try {
      const sign = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "avatar", contentType: file.type, size: file.size }),
      });
      const s = await sign.json();
      if (!sign.ok) throw new Error(s.error ?? "Upload failed");
      const put = await fetch(s.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) throw new Error("Upload failed");
      const confirm = await fetch("/api/uploads", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "avatar", key: s.key }),
      });
      const c = await confirm.json();
      if (!confirm.ok) throw new Error(c.error ?? "Could not save avatar");
      setProfile((p) => (p ? { ...p, avatar: c.url } : p));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  if (!profile) return null;

  return (
    <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold font-display text-foreground">Your profile</h2>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setDraft(profile.displayName);
              setEditing(true);
            }}
            className="text-xs text-muted-foreground hover:text-foreground hover:underline inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-[var(--r-ctl)] px-1"
          >
            <Pencil className="h-3 w-3" /> Edit
          </button>
        )}
      </div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          aria-label="Change profile picture"
          className="group relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Avatar className="h-14 w-14">
            {profile.avatar ? (
              <AvatarImage src={profile.avatar} alt={profile.displayName} />
            ) : null}
            <AvatarFallback className="text-base font-semibold">
              {initialsOf(profile.displayName)}
            </AvatarFallback>
          </Avatar>
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            <Camera className="h-4 w-4 text-white" aria-hidden="true" />
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void uploadAvatar(f);
              e.target.value = "";
            }}
          />
        </button>

        <div className="flex-1 min-w-0">
          {editing ? (
            <div className="space-y-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, 50))}
                placeholder="Your display name"
                className="w-full rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                autoFocus
              />
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground/60 tabular-nums">{draft.length}/50</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(profile.displayName);
                      setEditing(false);
                      setError(null);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground rounded-[var(--r-ctl)] px-2 py-1 inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <X className="h-3 w-3" /> Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving || draft.trim().length < 2}
                    onClick={save}
                    className="text-xs bg-accent text-accent-foreground rounded-[var(--r-ctl)] px-3 py-1 inline-flex items-center gap-1 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <Check className="h-3 w-3" /> Save
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-foreground truncate">
                {profile.displayName}
              </p>
              {profile.email && (
                <p className="text-[13px] text-muted-foreground truncate">{profile.email}</p>
              )}
              <p className="text-[11px] text-muted-foreground/70">
                Avatar synced from Discord automatically.
              </p>
            </div>
          )}
        </div>
      </div>

      {error && <p className="text-xs text-destructive mt-3" role="alert">{error}</p>}
    </div>
  );
}

