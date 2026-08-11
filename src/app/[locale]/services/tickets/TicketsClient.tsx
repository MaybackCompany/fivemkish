"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Ticket, MessageSquare, Clock, Check, ArrowRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { localizedPath } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";

interface TicketItem {
  id: string;
  status: "pending" | "in_progress" | "completed" | "cancelled";
  clientMessage: string;
  openedAt: string;
  updatedAt: string;
  completedAt: string | null;
  discordThread: string | null;
  product: {
    slug: string;
    title: string;
    deliveryChannel: "ticket" | "discord" | "email" | "instant";
    ticketInstructions: string;
  };
}

const STATUS_META: Record<
  TicketItem["status"],
  { label: string; icon: typeof Clock; className: string }
> = {
  pending: {
    label: "Awaiting details",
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

export default function TicketsListPage() {
  const locale = useLocale();
  const [tickets, setTickets] = useState<TicketItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/services/tickets")
      .then((r) => r.json())
      .then((d: { tickets?: TicketItem[]; error?: string }) => {
        if (d.error) {
          setError(d.error);
          return;
        }
        setTickets(d.tickets ?? []);
      })
      .catch(() => setError("Unable to load tickets."));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="mb-8">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Services
          </span>
          <h1 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-[-0.025em] text-foreground">
            Your service tickets
          </h1>
          <p className="mt-3 max-w-[56ch] text-pretty text-[15px] text-muted-foreground">
            Every service purchase opens a ticket here. Hand us the details and a Quasar
            engineer picks it up.
          </p>
        </div>

        {error && (
          <div className="rounded-[var(--r-ctl)] border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {!tickets && !error && <LoadingState label="Loading tickets..." />}

        {tickets?.length === 0 && (
          <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-10 text-center">
            <Ticket className="mx-auto h-6 w-6 text-muted-foreground" />
            <h2 className="mt-3 font-display text-base font-semibold text-foreground">
              No tickets yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Browse member services to buy a debug triage, script review, or Tebex audit.
              Your ticket opens here automatically.
            </p>
            <Link
              href={localizedPath(locale, "/services")}
              className="mt-5 inline-flex items-center gap-1.5 rounded-[var(--r-ctl)] bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Browse services
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        {tickets && tickets.length > 0 && (
          <ul className="space-y-3">
            {tickets.map((t) => {
              const meta = STATUS_META[t.status];
              const Icon = meta.icon;
              const isDiscord = t.product.deliveryChannel === "discord";
              return (
                <li key={t.id}>
                  <Link
                    href={localizedPath(locale, `/services/tickets/${t.id}`)}
                    className="group flex flex-col gap-3 rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5 transition-colors hover:border-accent/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="mb-1.5 flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.className}`}
                        >
                          <Icon className="h-3 w-3" />
                          {meta.label}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          {isDiscord ? (
                            <>
                              <MessageSquare className="h-3 w-3" /> Discord
                            </>
                          ) : (
                            <>
                              <Ticket className="h-3 w-3" /> Ticket
                            </>
                          )}
                        </span>
                      </div>
                      <h3 className="truncate font-display text-base font-semibold text-foreground group-hover:text-accent">
                        {t.product.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Opened{" "}
                        <span className="tabular-nums">
                          {new Date(t.openedAt).toLocaleDateString()}
                        </span>
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

