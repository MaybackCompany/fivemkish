"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  ArrowLeft,
  Check,
  Clock,
  Loader2,
  MessageSquare,
  Ticket,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { localizedPath } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";

interface TicketDetail {
  id: string;
  status: "pending" | "in_progress" | "completed" | "cancelled";
  clientMessage: string;
  heardAbout?: string | null;
  teamNotes: string;
  discordThread: string | null;
  openedAt: string;
  updatedAt: string;
  completedAt: string | null;
  product: {
    slug: string;
    title: string;
    pathTag: string | null;
    deliveryChannel: "ticket" | "discord" | "email" | "instant";
    ticketInstructions: string;
  };
  purchase: {
    amount: number;
    createdAt: string;
  };
}

const STATUS_META: Record<
  TicketDetail["status"],
  { label: string; icon: typeof Clock; className: string }
> = {
  pending: {
    label: "Awaiting your details",
    icon: Clock,
    className: "bg-[var(--warning-tint)] text-warning",
  },
  in_progress: {
    label: "In progress",
    icon: Clock,
    className: "bg-[var(--accent-tint)] text-accent",
  },
  completed: {
    label: "Completed",
    icon: Check,
    className: "bg-[var(--success-tint)] text-success",
  },
  cancelled: {
    label: "Cancelled",
    icon: Check,
    className: "bg-muted text-muted-foreground",
  },
};

export default function TicketDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale();
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [message, setMessage] = useState("");
  const [heardAbout, setHeardAbout] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.id) return;
    fetch(`/api/services/tickets/${params.id}`)
      .then((r) => {
        if (r.status === 404) {
          router.push(localizedPath(locale, "/services/tickets"));
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setTicket(d.ticket);
        setMessage(d.ticket.clientMessage ?? "");
        setHeardAbout(d.ticket.heardAbout ?? "");
      })
      .catch(() => setError("Unable to load ticket."));
  }, [locale, params?.id, router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!ticket) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/services/tickets/${ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientMessage: message, heardAbout }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Save failed");
      setTicket(data.ticket ? { ...ticket, clientMessage: data.ticket.clientMessage } : ticket);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (!ticket) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="mx-auto max-w-3xl px-6 py-12">
          <LoadingState size="page" label="Loading ticket..." />
        </main>
      </div>
    );
  }

  const meta = STATUS_META[ticket.status];
  const StatusIcon = meta.icon;
  const locked = ticket.status === "completed" || ticket.status === "cancelled";
  const isDiscord = ticket.product.deliveryChannel === "discord";

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="mx-auto max-w-3xl px-6 py-10">
        <Link
          href={localizedPath(locale, "/services/tickets")}
          className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          All tickets
        </Link>

        <div className="mb-6">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
            >
              <StatusIcon className="h-3 w-3" />
              {meta.label}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {isDiscord ? (
                <>
                  <MessageSquare className="h-3 w-3" /> Private Discord
                </>
              ) : (
                <>
                  <Ticket className="h-3 w-3" /> Dashboard ticket
                </>
              )}
            </span>
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            {ticket.product.title}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Opened {new Date(ticket.openedAt).toLocaleString()}
          </p>
        </div>

        {/* Instructions panel */}
        {ticket.product.ticketInstructions && (
          <section className="mb-6 rounded-xl border border-accent/30 bg-accent/5 p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-accent">
              What we need from you
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground">
              {ticket.product.ticketInstructions}
            </p>
          </section>
        )}

        {/* Discord handoff */}
        {isDiscord && ticket.discordThread && (
          <section className="mb-6 rounded-xl border border-info/30 bg-info/5 p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-info">
              Your private channel
            </h2>
            <p className="mt-2 text-sm text-foreground">
              Your strategist is waiting inside:{" "}
              <a
                href={ticket.discordThread}
                className="font-medium text-info underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Discord channel
              </a>
            </p>
          </section>
        )}

        {/* Client message form */}
        <section className="rounded-xl border border-border bg-card p-6">
          <form onSubmit={handleSave}>
            <label
              htmlFor="clientMessage"
              className="block font-display text-sm font-semibold text-foreground"
            >
              Details for the team
            </label>
            <p className="mt-1 text-xs text-muted-foreground">
              Be specific. The more context you give, the faster we ship.
            </p>
            <textarea
              id="clientMessage"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={locked}
              rows={8}
              placeholder="Server IP, framework, exact error logs, or a link to what you need reviewed..."
              className="mt-3 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
            />

            {/* T1.11 attribution backstop. Cookies get cleared, blocked, and
                lost across the OTP round trip, so some purchases will always
                arrive with no first-touch. Asking once, here, is the only
                source that survives that. Optional and free-text: a dropdown of
                our own guesses cannot report a channel we never thought of,
                which is the whole point of a backstop. */}
            <label
              htmlFor="heardAbout"
              className="mt-6 block font-display text-sm font-semibold text-foreground"
            >
              How did you find us?
            </label>
            <p className="mt-1 text-xs text-muted-foreground">
              Optional, and it genuinely helps us know where to keep showing up.
            </p>
            <input
              id="heardAbout"
              type="text"
              value={heardAbout}
              onChange={(e) => setHeardAbout(e.target.value)}
              disabled={locked}
              maxLength={500}
              placeholder="YouTube, a friend, the Quasar Discord, Google..."
              className="mt-3 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
            />

            {error && (
              <p className="mt-3 text-xs text-destructive">{error}</p>
            )}

            <div className="mt-4 flex items-center gap-3">
              <button
                type="submit"
                disabled={saving || locked}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving
                  </>
                ) : saved ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Saved
                  </>
                ) : (
                  "Save details"
                )}
              </button>
              {locked && (
                <span className="text-xs text-muted-foreground">
                  This ticket is closed.
                </span>
              )}
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

