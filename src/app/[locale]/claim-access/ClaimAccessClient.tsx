"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
} from "@/components/icons";

const DISCORD_INVITE =
  DISCORD_INVITE_URL;

interface ClaimAccessClientProps {
  locale: string;
  authenticated: boolean;
  isMember: boolean;
  hasDiscord: boolean;
  rolesClaimed: boolean;
  signInHref: string;
  pricingHref: string;
  dashboardHref: string;
  classroomHref: string;
}

type SyncStatus = "idle" | "syncing" | "success" | "partial" | "error";

function Card({
  children,
  announce,
}: {
  children: React.ReactNode;
  announce?: "status" | "alert";
}) {
  return (
    <div
      role={announce}
      aria-live={announce === "status" ? "polite" : undefined}
      className="rounded-[var(--r-card)] border border-border bg-card p-6 shadow-[var(--shadow-card)] md:p-8"
    >
      {children}
    </div>
  );
}

/**
 * Claim-access state machine. Server resolves authentication + entitlement +
 * Discord link status; this component drives the interactive steps (connect
 * Discord, sync roles with retry). It never grants access itself — every state
 * reflects server-verified entitlement.
 */
export default function ClaimAccessClient({
  authenticated,
  isMember,
  hasDiscord,
  rolesClaimed,
  signInHref,
  pricingHref,
  dashboardHref,
  classroomHref,
}: ClaimAccessClientProps) {
  const [status, setStatus] = useState<SyncStatus>(
    rolesClaimed ? "success" : "idle",
  );
  const [busy, setBusy] = useState(false);

  const sync = useCallback(async () => {
    setBusy(true);
    setStatus("syncing");
    try {
      const res = await fetch("/api/discord/claim-role", { method: "POST" });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; failed?: string[] }
        | null;
      if (!res.ok || !data) {
        setStatus("error");
      } else if (data.ok) {
        setStatus("success");
      } else {
        setStatus("partial");
      }
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  }, []);

  // Auto-sync once when the user is an entitled member with Discord linked and
  // has not already claimed.
  const shouldAutoSync =
    authenticated && isMember && hasDiscord && !rolesClaimed;
  useEffect(() => {
    if (shouldAutoSync) void sync();
    // run once on mount for the eligible state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 1) Not signed in.
  if (!authenticated) {
    return (
      <Card>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Access your purchase
        </h1>
        <p className="mt-2 text-muted-foreground">
          Sign in to your FiveMCoach account to open the membership you
          bought and sync your Discord roles.
        </p>
        <Link
          href={signInHref}
          className="mt-6 inline-flex items-center gap-1.5 rounded-[var(--r-pill)] bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Sign in to continue
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Card>
    );
  }

  // 2) Signed in but no active entitlement.
  if (!isMember) {
    return (
      <Card>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          No active membership
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight">
          Nothing to claim yet
        </h1>
        <p className="mt-2 text-muted-foreground">
          We could not find an active plan or lifetime purchase on your account.
          Choose a plan to unlock the classroom, member tools, and community, then
          come back to sync your Discord roles.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={pricingHref}
            className="inline-flex items-center gap-1.5 rounded-[var(--r-pill)] bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            See plans and pricing
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href={DISCORD_INVITE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-[var(--r-pill)] border border-border px-5 py-3 text-sm font-medium transition-colors duration-150 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <MessageCircle className="h-4 w-4" />
            Join the Discord
          </a>
        </div>
      </Card>
    );
  }

  // 3) Entitled member, Discord not linked.
  if (!hasDiscord) {
    return (
      <Card>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Connect your Discord
        </h1>
        <p className="mt-2 text-muted-foreground">
          Your access is active. Link your Discord account so we can assign your
          member roles in the server.
        </p>
        <button
          type="button"
          disabled={busy}
          aria-busy={busy}
          onClick={() => {
            setBusy(true);
            void signIn("discord", { callbackUrl: window.location.href });
          }}
          className="mt-6 inline-flex items-center gap-1.5 rounded-[var(--r-pill)] bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Connect Discord
        </button>
      </Card>
    );
  }

  // 4) Entitled member with Discord linked — sync states.
  if (status === "success") {
    return (
      <Card announce="status">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight">
          You are all set
        </h1>
        <p className="mt-2 text-muted-foreground">
          Your Discord roles are synced and your access is active. Jump in.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={dashboardHref}
            className="inline-flex items-center gap-1.5 rounded-[var(--r-pill)] bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Go to dashboard
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href={classroomHref}
            className="inline-flex items-center gap-1.5 rounded-[var(--r-pill)] border border-border px-5 py-3 text-sm font-medium transition-colors duration-150 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Open the classroom
          </Link>
        </div>
      </Card>
    );
  }

  if (status === "partial" || status === "error") {
    const isPartial = status === "partial";
    return (
      <Card announce="alert">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Almost there
        </h1>
        <p className="mt-2 text-muted-foreground">
          {isPartial
            ? "We assigned what we could, but some roles did not stick. The usual cause is not being in the Discord server yet. Join the server, then retry."
            : "We could not reach Discord to sync your roles. Make sure you have joined the server, then retry."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={DISCORD_INVITE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-[var(--r-pill)] border border-border px-5 py-3 text-sm font-medium transition-colors duration-150 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <MessageCircle className="h-4 w-4" />
            Join the Discord
          </a>
          <button
            type="button"
            disabled={busy}
            aria-busy={busy}
            onClick={() => void sync()}
            className="inline-flex items-center gap-1.5 rounded-[var(--r-pill)] bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground transition-transform duration-150 hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Retry sync
          </button>
        </div>
      </Card>
    );
  }

  // syncing / idle
  return (
    <Card>
      <div className="flex items-center gap-3" role="status" aria-live="polite">
        <Loader2 className="h-6 w-6 animate-spin text-accent" aria-hidden="true" />
        <h1 className="font-display text-xl font-semibold">
          Syncing your Discord roles
        </h1>
      </div>
      <p className="mt-2 text-muted-foreground">
        This only takes a moment. Hang tight.
      </p>
    </Card>
  );
}
