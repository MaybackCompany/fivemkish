"use client";

import { useState, type ReactElement } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Code2, Loader2, Server } from "lucide-react";
import type { UserPath } from "@/lib/user-path";
import { localizedHref } from "../../app/[locale]/dashboard/_components/helpers";

interface TrackChooserProps {
  locale: string;
  selectedPath: UserPath | null;
}

interface TrackDef {
  id: "server" | "scripts";
  path: UserPath;
  title: string;
  desc: string;
  Icon: typeof Server;
}

// Both School tracks, always shown. The member is never locked to one: the
// current pick is highlighted, the other can be switched to in one click
// (persists via PUT /api/user/path, the same field onboarding writes).
const TRACKS: TrackDef[] = [
  {
    id: "server",
    path: "server_owner",
    title: "Run a server",
    desc: "Deploy, configure, and operate a FiveM server end to end.",
    Icon: Server,
  },
  {
    id: "scripts",
    path: "developer",
    title: "Write scripts",
    desc: "Lua, NUI, and framework development from zero.",
    Icon: Code2,
  },
];

export function TrackChooser({ locale, selectedPath }: TrackChooserProps): ReactElement {
  const router = useRouter();
  const [busy, setBusy] = useState<UserPath | null>(null);

  async function open(track: TrackDef) {
    const href = localizedHref(locale, `/school/track/${track.id}`);
    // Already the active path -> just open it.
    if (track.path === selectedPath) {
      router.push(href);
      return;
    }
    // Switch the saved path, then open. Navigation still happens if the save
    // fails (the track is viewable regardless; the pick is a preference).
    setBusy(track.path);
    try {
      await fetch("/api/user/path", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: track.path }),
      });
    } catch {
      /* non-blocking: tracks are not access-gated by path */
    }
    router.push(href);
    router.refresh();
  }

  return (
    <section aria-label="FiveM School tracks" className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] font-medium uppercase tracking-normal text-accent">
          FiveM School · Guides
        </p>
        {selectedPath && (
          <span className="text-[11px] text-muted-foreground">Switch anytime</span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {TRACKS.map((track) => {
          const active = track.path === selectedPath;
          const loading = busy === track.path;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => open(track)}
              aria-current={active ? "true" : undefined}
              className={`group flex flex-col gap-3 rounded-[var(--r-card)] border p-5 text-left transition-[border-color,background-color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                active
                  ? "border-[var(--orange-ring)] bg-[var(--accent-tint)] hover:border-accent"
                  : "border-border bg-card hover:-translate-y-px hover:border-[var(--border-strong)]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-[var(--r-ctl)] ${
                    active ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"
                  }`}
                  aria-hidden="true"
                >
                  <track.Icon className="h-5 w-5" />
                </span>
                {active && (
                  <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                    Your track
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <h3 className="font-display text-[17px] font-semibold leading-snug text-foreground">
                  {track.title}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{track.desc}</p>
              </div>

              <span
                className={`mt-auto inline-flex items-center gap-1.5 text-[13px] font-semibold ${
                  active ? "text-accent" : "text-foreground"
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Switching...
                  </>
                ) : (
                  <>
                    {active ? "Continue" : "Switch & open"}
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

