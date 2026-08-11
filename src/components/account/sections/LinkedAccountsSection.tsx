"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { localizedPath } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";

const LINK_STATUS_MESSAGES: Record<string, string> = {
  linked: "Discord connected. Your roles are syncing.",
  already_linked: "That Discord account is already linked to another member. Use a different one or contact support.",
  cancelled: "Discord connection cancelled.",
  config_error: "Discord linking is temporarily unavailable. Try again shortly.",
  link_failed: "Could not connect Discord. Please try again.",
};

interface AuthAccountData {
  email: string | null;
  emailVerifiedAt: string | null;
  discordId: string | null;
  discordRolesClaimed: boolean;
  accounts: { provider: string; createdAt: string }[];
}

function providerLabel(provider: string): string {
  if (provider === "github") return "GitHub";
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

export function LinkedAccountsSection() {
  const locale = useLocale();
  const [data, setData] = useState<AuthAccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/me/auth")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => setData(payload))
      .finally(() => setLoading(false));
  }, []);

  // Surface the outcome of the Discord link round-trip (?discord=...), then
  // strip the param so a refresh doesn't replay the message.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("discord");
    if (status && LINK_STATUS_MESSAGES[status]) {
      setMessage(LINK_STATUS_MESSAGES[status]);
      params.delete("discord");
      const qs = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash);
    }
  }, []);

  async function claimDiscordRoles() {
    setClaiming(true);
    setMessage(null);
    try {
      const res = await fetch("/api/discord/claim-role", { method: "POST" });
      const payload = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.ok) {
        // The pull updated discordRolesJson, but the session permissionLevel and
        // the cached /api/me entitlement are recomputed only on the next full
        // request. Reload so the nav, badge, and module locks reflect the newly
        // imported roles immediately (no manual refresh, no stale lock).
        setMessage("Discord roles synced. Refreshing...");
        window.location.reload();
        return;
      }
      setMessage(payload?.error ?? "Could not sync roles.");
    } catch {
      setMessage("Could not sync roles.");
    } finally {
      setClaiming(false);
    }
  }

  return (
    <section id="linked-accounts" className="scroll-mt-24">
      <header className="mb-4">
        <h2 className="font-display text-2xl font-semibold">Linked accounts</h2>
      </header>

      <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5">
        {loading ? (
          <LoadingState label="Loading linked accounts..." />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-4">
                <p className="text-[13px] text-muted-foreground">Email</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {data?.email ?? "No email saved"}
                </p>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {data?.emailVerifiedAt ? "Verified" : "Verification required"}
                </p>
              </div>
              <div className="rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-4">
                <p className="text-[13px] text-muted-foreground">Discord</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {data?.discordId ? "Connected" : "Not connected"}
                </p>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {data?.discordRolesClaimed ? "Roles claimed" : "Roles not claimed"}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-mono uppercase tracking-wide text-muted-foreground">
                OAuth providers
              </p>
              {data?.accounts.length ? (
                <div className="flex flex-wrap gap-2">
                  {data.accounts.map((account) => (
                    <span
                      key={`${account.provider}-${account.createdAt}`}
                      className="rounded-full border border-border px-3 py-1 text-[13px] font-semibold text-foreground"
                    >
                      {providerLabel(account.provider)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  No Discord account linked yet.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  // Session-bound link flow: binds Discord to THIS account via a
                  // signed state token, not by email match (which could attach
                  // it to a different account when the emails differ).
                  const next = encodeURIComponent(localizedPath(locale, "/account#linked-accounts"));
                  window.location.href = `/api/discord/link/start?next=${next}`;
                }}
                className="rounded-[var(--r-ctl)] border border-border bg-transparent px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Connect Discord
              </button>
              <button
                type="button"
                onClick={claimDiscordRoles}
                disabled={!data?.discordId || claiming}
                className="rounded-[var(--r-ctl)] bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                {claiming ? "Syncing..." : "Sync Discord roles"}
              </button>
            </div>

            {message && (
              <p className="rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-[13px] leading-relaxed text-foreground">
                {message}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

