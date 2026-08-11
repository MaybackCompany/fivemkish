import { pathLabel } from "@/lib/user-path";
import type { EventItem, PathValue, PurchasedProduct } from "./types";
import { localePathPrefix } from "@/i18n/config";

export function localizedHref(locale: string, path: string): string {
  return path === "/" ? `${localePathPrefix(locale) || "/"}` : `${localePathPrefix(locale)}${path}`;
}

// ---------------------------------------------------------------------------
// Dashboard payload shaping — shared by page.tsx (server first paint) and
// DashboardClient's fallback fetch so the two paths can never disagree.
// ---------------------------------------------------------------------------

/** /api/events returns an array. Dashboard shows max 2 upcoming. */
export function shapeEvents(json: unknown): EventItem[] {
  const list: EventItem[] = Array.isArray(json) ? (json as EventItem[]) : [];
  return list.slice(0, 2);
}

interface PurchaseRow {
  id: string;
  createdAt: string;
  product?: {
    title: string;
    slug: string;
    type: string;
    price?: number | null;
    coverImage?: string | null;
  } | null;
}

/** /api/me/purchases returns { purchases } (or an array). Rows without a product are dropped. */
export function shapePurchases(json: unknown): PurchasedProduct[] {
  const rows: PurchaseRow[] = Array.isArray(json)
    ? (json as PurchaseRow[])
    : ((json as { purchases?: PurchaseRow[] } | null)?.purchases ?? []);
  return rows
    .filter((r): r is PurchaseRow & { product: NonNullable<PurchaseRow["product"]> } => !!r.product)
    .map((r) => ({
      id: r.id,
      title: r.product.title,
      slug: r.product.slug,
      price: r.product.price ?? 0,
      type: r.product.type,
      coverImage: r.product.coverImage ?? null,
      createdAt: r.createdAt,
    }));
}

// Canonical share copy lives in src/lib/affiliates.ts (recurring model).
export { buildShareTemplates } from "@/lib/affiliates";

export function timeAgo(dateStr: string): string {
  const seconds = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / 1000,
  );
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatEventDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatBillingDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Persona label for the welcome primer. Routes through PATH_LABELS (the single
 * source of truth) so the rename stays global; a null/unknown path keeps the
 * neutral "Builder" framing the primer was written for.
 */
export function pathPrimerLabel(path: PathValue | null | undefined): string {
  return path ? pathLabel(path) : "Builder";
}

