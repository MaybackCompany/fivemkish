"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Loader2, ShieldCheck } from "lucide-react";
import { DiscordIcon } from "@/components/icons/DiscordIcon";
import { trackEvent } from "@/lib/analytics";

const DISCORD_INVITE =
  DISCORD_INVITE_URL;

type Phase =
  | "loading"
  | "not_connected"
  | "connected_unclaimed"
  | "claiming"
  | "claimed"
  | "partial"
  | "needs_join"
  | "error";

interface DiscordRolesPanelProps {
  /** Tier name for copy, e.g. "Elite". Falls back to "member". */
  tierName?: string | null;
  /**
   * True when the page was reached straight back from the Discord OAuth link
   * (the panel sets ?discord=connected as the callback). Triggers an automatic
   * role grant so the buyer never has to press a second button.
   */
  autoClaim?: boolean;
}

/**
 * Mandatory post-purchase step: connect Discord and receive the roles the
 * purchase grants. Handles every entry state:
 *  - no Discord linked  -> OAuth link, then auto-grant on return
 *  - linked, unclaimed  -> grant on click (or automatically after linking)
 *  - already granted     -> jump into the server
 * The roles themselves are assigned server-side by POST /api/discord/claim-role
 * (Academy Member + the active tier role), so this component only orchestrates.
 */
export function DiscordRolesPanel({ tierName, autoClaim }: DiscordRolesPanelProps) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const claimedOnce = useRef(false);
  const roleLabel = tierName ? `${tierName} roles` : "member roles";

  const claim = useCallback(async () => {
    if (claimedOnce.current) return;
    claimedOnce.current = true;
    setPhase("claiming");
    setError(null);
    trackEvent("discord_claim_started");
    try {
      const res = await fetch("/api/discord/claim-role", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        assigned?: string[];
        failed?: string[];
        needsJoin?: boolean;
      };
      if (!res.ok) {
        claimedOnce.current = false;
        setError(data?.error || "We could not assign your roles.");
        setPhase("error");
        return;
      }
      const assignedN = data.assigned?.length ?? 0;
      const failedN = data.failed?.length ?? 0;
      if (data.needsJoin || (assignedN === 0 && failedN > 0)) {
        // Member is not in the Discord server yet (every PUT 404s) — guide them
        // to join instead of a dead "open a ticket"; allow re-claim after join.
        claimedOnce.current = false;
        setPhase("needs_join");
      } else if (failedN > 0) {
        setPhase("partial");
        trackEvent("discord_claim_completed", { assigned: assignedN, failed: failedN });
      } else {
        setPhase("claimed");
        trackEvent("discord_claim_completed", { assigned: assignedN, failed: failedN });
      }
    } catch {
      claimedOnce.current = false;
      setError("Network error. Please try again.");
      setPhase("error");
    }
  }, []);

  // Resolve the current connect/claim state on mount, and auto-grant when we
  // have just returned from the Discord OAuth link.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/discord/claim-role")
      .then((r) => r.json())
      .then((d: { claimed?: boolean; hasDiscord?: boolean }) => {
        if (cancelled) return;
        if (d.claimed) {
          setPhase("claimed");
        } else if (d.hasDiscord) {
          if (autoClaim) void claim();
          else setPhase("connected_unclaimed");
        } else {
          setPhase("not_connected");
        }
      })
      .catch(() => {
        if (!cancelled) setPhase("not_connected");
      });
    return () => {
      cancelled = true;
    };
  }, [autoClaim, claim]);

  function connect() {
    // Session-bound LINK flow (NOT signIn): /api/discord/link/start binds Discord
    // to the CURRENT account and returns here. signIn("discord") instead ran a
    // fresh provider login that dumped the buyer on the sign-in page (and could
    // mis-link by email). Return to this exact page with the marker so roles
    // auto-grant on arrival.
    const url = new URL(window.location.href);
    url.searchParams.set("discord", "connected");
    const next = url.pathname + url.search;
    window.location.href = `/api/discord/link/start?next=${encodeURIComponent(next)}`;
  }

  const done = phase === "claimed" || phase === "partial";

  // Tone: accent invitation until done, success once roles are live, danger on
  // hard failure. Built from canonical tokens (no raw hex, no purple).
  const tone = done
    ? "border-[var(--success)]/40 bg-[var(--success-tint)]"
    : phase === "error"
      ? "border-[var(--destructive)]/40 bg-[var(--destructive-tint)]"
      : "border-accent/40 bg-[var(--accent-tint)]";

  return (
    <div className={`rounded-2xl border p-5 text-left sm:p-6 ${tone}`}>
      <div className="flex items-start gap-4">
        <span
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--discord)] text-white"
          aria-hidden="true"
        >
          <DiscordIcon className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold text-foreground">
              {done ? "Discord roles active" : "Connect Discord"}
            </h2>
            {!done && (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-[var(--accent-tint)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Required
              </span>
            )}
          </div>

          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {phase === "loading" && "Checking your Discord connection..."}
            {phase === "not_connected" &&
              `Connect your account and your ${roleLabel} are assigned automatically. This is how you unlock channels, live sessions, and support.`}
            {phase === "connected_unclaimed" &&
              `Your Discord is linked. Grant your ${roleLabel} to unlock channels, live sessions, and support.`}
            {phase === "needs_join" &&
              `You're not in our Discord server yet. Join, and your ${roleLabel} are assigned automatically.`}
            {phase === "claiming" && `Assigning your ${roleLabel} on Discord...`}
            {phase === "claimed" &&
              `Your ${roleLabel} are live on Discord. If you don't see the channels, fully restart Discord.`}
            {phase === "partial" &&
              "Your base role is live. The tier role didn't stick: open a ticket and we fix it in minutes."}
            {phase === "error" && (error ?? "Something went wrong.")}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {phase === "loading" && (
              <span className="inline-flex h-9 items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              </span>
            )}

            {phase === "not_connected" && (
              <button
                type="button"
                onClick={connect}
                className="inline-flex h-10 items-center gap-2 rounded-[var(--r-ctl)] bg-[var(--discord)] px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-[#4752C4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <DiscordIcon className="h-4 w-4" />
                Connect Discord
              </button>
            )}

            {phase === "connected_unclaimed" && (
              <button
                type="button"
                onClick={claim}
                className="inline-flex h-10 items-center gap-2 rounded-[var(--r-ctl)] bg-accent px-5 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Get my roles
              </button>
            )}

            {phase === "needs_join" && (
              <>
                <a
                  href={DISCORD_INVITE}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-[var(--r-ctl)] bg-[var(--discord)] px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-[#4752C4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <DiscordIcon className="h-4 w-4" />
                  Join the server
                </a>
                <button
                  type="button"
                  onClick={() => {
                    claimedOnce.current = false;
                    void claim();
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-[var(--r-ctl)] bg-accent px-5 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  I&apos;ve joined, get my roles
                </button>
              </>
            )}

            {phase === "claiming" && (
              <span className="inline-flex h-10 items-center gap-2 rounded-[var(--r-ctl)] bg-accent/60 px-5 text-sm font-semibold text-accent-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Assigning...
              </span>
            )}

            {done && (
              <a
                href={DISCORD_INVITE}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-[var(--r-ctl)] bg-[var(--discord)] px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-[#4752C4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Open Discord
                <ArrowUpRight className="h-4 w-4" />
              </a>
            )}

            {phase === "error" && (
              <button
                type="button"
                onClick={() => {
                  claimedOnce.current = false;
                  void claim();
                }}
                className="inline-flex h-10 items-center gap-2 rounded-[var(--r-ctl)] bg-accent px-5 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-150 hover:-translate-y-px hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Try again
              </button>
            )}

            {done && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--success)]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Roles synced
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

