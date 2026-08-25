"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Users2 } from "@/components/icons";
import { localePathPrefix } from "@/i18n/config";

export function AcceptSeatClient({
  token,
  ownerName,
  seatRole,
  locale,
}: {
  token: string;
  ownerName: string;
  seatRole: string;
  locale: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/team/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(j.error ?? "Could not accept the invite.");
        return;
      }
      router.push(`${localePathPrefix(locale)}/dashboard`);
      router.refresh();
    } catch {
      setError("Could not accept the invite. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
        <Users2 className="h-5 w-5" aria-hidden="true" />
      </span>
      <h1 className="mt-5 font-display text-2xl font-semibold text-foreground">
        Join {ownerName}&apos;s team
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        You were invited as <strong className="text-foreground">{seatRole}</strong>. Accepting links your
        account to their membership and unlocks the same access while your seat is active.
      </p>
      <button
        type="button"
        onClick={accept}
        disabled={busy}
        aria-busy={busy}
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-[var(--r-pill)] bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-50"
      >
        {busy ? "Joining..." : "Accept team seat"}
      </button>
      {error && <p className="mt-3 text-xs text-destructive" role="alert">{error}</p>}
    </>
  );
}
