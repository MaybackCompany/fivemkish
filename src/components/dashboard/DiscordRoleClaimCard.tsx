"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { DiscordIcon } from "@/components/icons/DiscordIcon";
import { localizedPath } from "@/lib/member-navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle2, X } from "lucide-react";

type Status =
  | "loading"
  | "needs_link"
  | "needs_claim"
  | "claiming"
  | "success"
  | "partial"
  | "error"
  | "hidden";

const DISCORD_INVITE = DISCORD_INVITE_URL;
const DISMISS_KEY = "qu_discord_claim_dismissed";
// Separate key: dismissing the "connect" nudge must not also hide the later
// "claim role" prompt (and vice versa) — they are two stages of the same flow.
const DISMISS_LINK_KEY = "qu_discord_link_dismissed";

export interface DiscordClaimState {
  claimed: boolean;
  hasDiscord: boolean;
}

interface DiscordRoleClaimCardProps {
  /**
   * When the parent already fetched /api/discord/claim-role (dashboard single
   * data pass), pass the result so the card renders in one paint instead of
   * popping in after its own fetch. `undefined` means "fetch yourself".
   */
  initialState?: DiscordClaimState | null;
}

function resolveInitialStatus(initialState?: DiscordClaimState | null): Status {
  if (initialState === undefined) return "loading";
  if (!initialState || initialState.claimed) return "hidden";
  const ls = typeof window !== "undefined" ? window.localStorage : null;
  // No Discord linked yet (email / GitHub signup): nudge them to connect so
  // their tier role lands on Discord and the community unlocks.
  if (!initialState.hasDiscord) {
    return ls?.getItem(DISMISS_LINK_KEY) === "1" ? "hidden" : "needs_link";
  }
  // Linked but role not yet claimed.
  return ls?.getItem(DISMISS_KEY) === "1" ? "hidden" : "needs_claim";
}

export function DiscordRoleClaimCard({ initialState }: DiscordRoleClaimCardProps = {}) {
  // Only rendered client-side after the dashboard data load, so reading
  // localStorage in the initializer cannot cause a hydration mismatch.
  const locale = useLocale();
  const [status, setStatus] = useState<Status>(() => resolveInitialStatus(initialState));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialState !== undefined) return;
    fetch("/api/discord/claim-role")
      .then((r) => r.json())
      .then((d) => {
        if (d.claimed) setStatus("hidden");
        else if (!d.hasDiscord) {
          setStatus(localStorage.getItem(DISMISS_LINK_KEY) === "1" ? "hidden" : "needs_link");
        } else {
          setStatus(localStorage.getItem(DISMISS_KEY) === "1" ? "hidden" : "needs_claim");
        }
      })
      .catch(() => setStatus("hidden"));
  }, [initialState]);

  function connectDiscord() {
    // Session-bound link flow: binds Discord to the CURRENT user via a signed
    // state token, not by email match (which could attach to the wrong account).
    const next = encodeURIComponent(localizedPath(locale, "/dashboard"));
    window.location.href = `/api/discord/link/start?next=${next}`;
  }

  async function claim() {
    setStatus("claiming");
    setError(null);
    try {
      const res = await fetch("/api/discord/claim-role", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "Could not assign your role");
        setStatus("error");
        return;
      }
      if (data.failed?.length > 0 && data.assigned?.length === 0) {
        setError("Discord did not accept the assignment. Open a ticket and we will fix it within minutes.");
        setStatus("error");
      } else if (data.failed?.length > 0) {
        setStatus("partial");
      } else {
        setStatus("success");
      }
    } catch {
      setError("Network error. Please try again.");
      setStatus("error");
    }
  }

  function dismiss() {
    if (typeof window !== "undefined") {
      localStorage.setItem(status === "needs_link" ? DISMISS_LINK_KEY : DISMISS_KEY, "1");
    }
    setStatus("hidden");
  }

  if (status === "hidden" || status === "loading") return null;

  // Once claimed (or partially), the banner reads as a success confirmation;
  // until then it carries the accent invitation. Mirrors the prototype's
  // accent-tint → success-tint transition on claim.
  const settled = status === "success" || status === "partial";
  const wrapClass = settled
    ? "border-[var(--success)] bg-[var(--success-tint)]"
    : status === "error"
      ? "border-[var(--destructive)] bg-[var(--destructive-tint)]"
      : "border-accent bg-[var(--accent-tint)]";
  const tileClass = settled
    ? "text-[var(--success)]"
    : status === "error"
      ? "text-[var(--destructive)]"
      : "text-accent";

  return (
    <div
      className={`relative mb-4 rounded-[var(--r-card)] border p-4 sm:px-5 ${wrapClass}`}
    >
      <button
        type="button"
        onClick={dismiss}
        className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground/60 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label="Dismiss"
      >
        <X className="h-3.5 w-3.5" />
      </button>

      <div className="flex items-start gap-4 pr-6 sm:items-center">
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-[var(--surface)] ${tileClass}`}
          aria-hidden="true"
        >
          <DiscordIcon className="h-[18px] w-[18px]" />
        </span>
        <div className="flex-1 min-w-0">
          {status === "needs_link" && (
            <>
              <h3 className="font-display text-[15px] font-semibold text-foreground mb-1">
                Connect Discord to unlock your roles
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                Link your Discord and your membership role lands automatically. Live classes, partner perks, and the community unlock with it.
              </p>
              <button
                type="button"
                onClick={connectDiscord}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Connect Discord
                <ArrowRight className="h-3 w-3" />
              </button>
            </>
          )}
          {(status === "needs_claim" || status === "claiming") && (
            <>
              <h3 className="font-display text-[15px] font-semibold text-foreground mb-1">
                Claim your Academy Member role on Discord
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                Live classes, partner perks, and Q&amp;A unlock the moment you claim. One click.
              </p>
              <button
                type="button"
                onClick={claim}
                disabled={status === "claiming"}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                {status === "claiming" ? (
                  <>
                    <span className="h-3 w-3 motion-safe:animate-spin rounded-full border-2 border-accent-foreground/30 border-t-accent-foreground" />
                    Assigning...
                  </>
                ) : (
                  <>
                    Claim my role
                    <ArrowRight className="h-3 w-3" />
                  </>
                )}
              </button>
            </>
          )}
          {status === "success" && (
            <>
              <h3 className="font-display text-sm font-semibold text-foreground mb-1 inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Role assigned
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                Your Academy Member role is live on Discord. If it does not show, log out and back in.
              </p>
              <Link
                href={DISCORD_INVITE}
                target="_blank"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Open Discord
                <ArrowRight className="h-3 w-3" />
              </Link>
            </>
          )}
          {status === "partial" && (
            <>
              <h3 className="font-display text-sm font-semibold text-foreground mb-1">
                Base role assigned, tier role pending
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                Your Academy Member role is live. Tier role did not stick. Open a ticket on Discord and we will fix it within minutes.
              </p>
              <Link
                href={DISCORD_INVITE}
                target="_blank"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Open Discord
                <ArrowRight className="h-3 w-3" />
              </Link>
            </>
          )}
          {status === "error" && (
            <>
              <h3 className="font-display text-sm font-semibold text-destructive mb-1">
                Could not assign your role
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                {error || "Try again, or open a ticket on Discord and we will fix it for you."}
              </p>
              <button
                type="button"
                onClick={claim}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Try again
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

