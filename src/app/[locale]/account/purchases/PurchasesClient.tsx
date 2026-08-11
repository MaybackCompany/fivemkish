"use client";

import { useEffect, useState } from "react";
import { DiscordIcon } from "@/components/icons/DiscordIcon";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  Package,
  Ticket,
  Check,
  Clock,
  ArrowRight,
  ShoppingBag,
  Video,
  Wrench,
  GraduationCap,
  FileText,
  Award,
  Boxes,
  CreditCard,
  type LucideIcon,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { localizedPath } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { formatMinorUnits } from "@/lib/pricing-matrix";

interface PurchaseItem {
  id: string;
  // Legacy USD-equivalent cents; prefer amountCharged + currency (the exact
  // amount Stripe charged in the buyer's currency).
  amount: number;
  amountCharged: number;
  currency: string;
  status: string;
  createdAt: string;
  // Catalog purchases carry a product; membership/tier purchases (e.g.
  // lifetime upgrades bought through Stripe) have no linked product.
  product: {
    slug: string;
    title: string;
    pathTag: string | null;
    membershipRequired: boolean;
    deliveryChannel: string;
    type: string;
  } | null;
  ticket: {
    id: string;
    status: "pending" | "in_progress" | "completed" | "cancelled";
    clientMessage: string;
    discordThread: string | null;
  } | null;
}

// Lucide tile icon keyed by product type. Falls back to Package for any
// type the catalog adds later.
const TYPE_ICON: Record<string, LucideIcon> = {
  consultation: Video,
  service: Wrench,
  course: GraduationCap,
  resource: FileText,
  certification: Award,
  bundle: Boxes,
  lead: Package,
};

const TICKET_STATUS: Record<
  NonNullable<PurchaseItem["ticket"]>["status"],
  { label: string; className: string; icon: LucideIcon }
> = {
  pending: {
    label: "Awaiting your details",
    className: "bg-[var(--warning-tint)] text-warning",
    icon: Clock,
  },
  in_progress: {
    label: "In progress",
    className: "bg-[var(--accent-tint)] text-accent",
    icon: Clock,
  },
  completed: {
    label: "Completed",
    className: "bg-[var(--success-tint)] text-success",
    icon: Check,
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-muted text-muted-foreground",
    icon: Check,
  },
};

// Show exactly what the buyer was charged: amountCharged is in the charged
// currency's minor units, so format it directly (no PPP conversion). Old rows
// predating amountCharged fall back to the legacy USD-equivalent `amount`.
function formatPurchaseAmount(purchase: PurchaseItem): string {
  return purchase.amountCharged > 0
    ? formatMinorUnits(purchase.amountCharged, purchase.currency)
    : formatMinorUnits(purchase.amount, purchase.currency || "USD");
}

function formatPurchaseDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PurchaseRow({
  purchase,
  locale,
}: {
  purchase: PurchaseItem;
  locale: string;
}) {
  const product = purchase.product;
  const isDiscord = product?.deliveryChannel === "discord";
  const TileIcon = product ? (TYPE_ICON[product.type] ?? Package) : CreditCard;
  const title = product?.title ?? "Membership";
  const ticketMeta = purchase.ticket ? TICKET_STATUS[purchase.ticket.status] : null;
  const TicketIcon = ticketMeta?.icon ?? Ticket;

  return (
    <li className="flex items-center gap-3 border-b border-border py-3 last:border-b-0">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--r-ctl)] bg-[var(--surface)] text-muted-foreground">
        <TileIcon className="h-4 w-4" aria-hidden />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-semibold text-foreground">
          {title}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          Purchased {formatPurchaseDate(purchase.createdAt)} · {formatPurchaseAmount(purchase)}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-2">
        {ticketMeta && (
          <span
            className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${ticketMeta.className}`}
          >
            <TicketIcon className="h-3 w-3" aria-hidden />
            {ticketMeta.label}
          </span>
        )}

        <span className="inline-flex items-center rounded-[5px] bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-accent">
          Purchased
        </span>

        {purchase.ticket ? (
          <Link
            href={localizedPath(locale, `/services/tickets/${purchase.ticket.id}`)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {isDiscord ? (
              <DiscordIcon className="h-3.5 w-3.5" />
            ) : (
              <Ticket className="h-3.5 w-3.5" aria-hidden />
            )}
            Open ticket
          </Link>
        ) : product ? (
          <Link
            href={localizedPath(locale, `/store/${product.slug}`)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            View
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        ) : (
          <Link
            href={localizedPath(locale, "/billing")}
            className="inline-flex h-8 items-center gap-1.5 rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Billing
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
      </span>
    </li>
  );
}

export default function PurchasesPage() {
  const locale = useLocale();
  const [purchases, setPurchases] = useState<PurchaseItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/me/purchases")
      .then((r) => r.json())
      .then((d: { purchases?: PurchaseItem[]; error?: string }) => {
        if (d.error) {
          setError(d.error);
          return;
        }
        setPurchases(d.purchases ?? []);
      })
      .catch(() => setError("Unable to load purchases."));
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="mx-auto max-w-4xl px-6 py-12">
        <div className="mb-6">
          <Link
            href={localizedPath(locale, "/account")}
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to account
          </Link>
        </div>

        <div className="mb-8">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Account
          </span>
          <h1 className="mt-1.5 font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-foreground">
            My purchases
          </h1>
          <p className="mt-2.5 max-w-[56ch] text-pretty text-[15px] text-muted-foreground">
            Every product and service you&apos;ve bought. Services link to an open ticket.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            {error}
          </div>
        )}

        {!purchases && !error && <LoadingState label="Loading purchases..." />}

        {purchases?.length === 0 && (
          <div className="rounded-xl border border-border bg-card p-10 text-center">
            <ShoppingBag className="mx-auto h-6 w-6 text-muted-foreground" />
            <h2 className="mt-3 font-display text-base font-semibold text-foreground">
              Nothing bought yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Browse the store for guides and strategy sessions, or member services for done-with-you
              builds.
            </p>
            <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-3">
              <Link
                href={localizedPath(locale, "/services")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Browse store
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={localizedPath(locale, "/services")}
                className="text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                Or member services
              </Link>
            </div>
          </div>
        )}

        {purchases && purchases.length > 0 && (
          <ul className="rounded-xl border border-border bg-card px-5">
            {purchases.map((p) => (
              <PurchaseRow key={p.id} purchase={p} locale={locale} />
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

