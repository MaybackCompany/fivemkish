import { db } from "@/lib/db";

/* ─── Shared shapes ──────────────────────────────────────── */

export interface RevenuePoint {
  /** Short month label, e.g. "Jan". */
  label: string;
  /** Whole-dollar revenue for that calendar month (memberships + store). */
  dollars: number;
}

/** One active-tier breakdown entry, e.g. `{ name: "Builder", count: 31 }`. */
export interface TierCount {
  name: string;
  count: number;
}

/** One lead-pipeline stage breakdown entry. */
export interface StageCount {
  stage: string;
  count: number;
}

/** One store-product-kind breakdown entry for the current month. */
export interface ProductKindCount {
  kind: string;
  count: number;
}

export interface OverviewStats {
  totalClients: number;
  mrrCents: number;
  activeSubs: number;
  openTickets: number;
  pendingApplications: number;
  leads7d: number;
  pipelineNew: number;
  leadsConverted: number;
  openLeads: number;
  /** Last 6 calendar months of revenue (oldest → newest) for the sparkline. */
  revenueSeries: RevenuePoint[];
  /** Active subscriptions grouped by tier name (desc by count, >0 only). */
  activeTiers: TierCount[];
  /** Open (non-won, non-lost) leads grouped by stage (desc by count, >0 only). */
  openLeadStages: StageCount[];
  /** This calendar month's completed store-product revenue, in cents. */
  storeRevenueCents: number;
  /** Top store-product kinds purchased this month (desc by count). */
  storeProductKinds: ProductKindCount[];
}

/* ─── Revenue series ─────────────────────────────────────── */

/**
 * Builds a 6-month revenue series from real Purchase + Subscription rows.
 * Each month sums completed store purchases (USD-equivalent `amount`) and
 * subscriptions started that month (`amountMinor`) — both in minor units —
 * matching the "memberships + store" framing on the KPI caption.
 */
async function getRevenueSeries(): Promise<RevenuePoint[]> {
  const now = new Date();
  const windowStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const buckets: RevenuePoint[] = [];
  const bucketIndex = new Map<string, number>();
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    bucketIndex.set(key, i);
    buckets.push({
      label: d.toLocaleDateString("en-US", { month: "short" }),
      dollars: 0,
    });
  }

  const [purchases, subscriptions] = await Promise.all([
    db.purchase.findMany({
      where: { status: "completed", createdAt: { gte: windowStart } },
      select: { amount: true, createdAt: true },
    }),
    db.subscription.findMany({
      where: { createdAt: { gte: windowStart } },
      select: { amountMinor: true, createdAt: true },
    }),
  ]);

  const addToBucket = (createdAt: Date, minorUnits: number) => {
    const key = `${createdAt.getFullYear()}-${createdAt.getMonth()}`;
    const idx = bucketIndex.get(key);
    if (idx !== undefined) buckets[idx].dollars += minorUnits;
  };

  for (const p of purchases) addToBucket(p.createdAt, p.amount);
  for (const s of subscriptions) addToBucket(s.createdAt, s.amountMinor);

  return buckets.map((b) => ({ ...b, dollars: Math.round(b.dollars / 100) }));
}

/* ─── Active-member tier breakdown ───────────────────────── */

async function getActiveTiers(): Promise<TierCount[]> {
  const grouped = await db.subscription.groupBy({
    by: ["tierId"],
    where: { status: { in: ["active", "trialing"] } },
    _count: { _all: true },
  });
  if (grouped.length === 0) return [];

  const tiers = await db.subscriptionTier.findMany({
    where: { id: { in: grouped.map((g) => g.tierId) } },
    select: { id: true, name: true },
  });
  const nameById = new Map(tiers.map((t) => [t.id, t.name]));

  return grouped
    .map((g) => ({ name: nameById.get(g.tierId) ?? "Other", count: g._count._all }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count);
}

/* ─── Open-lead stage breakdown ──────────────────────────── */

// Open = still in the pipeline (won/lost are terminal). Stage strings come
// straight from Lead.stage: new | contacted | qualified | won | lost.
const OPEN_LEAD_STAGES = ["new", "contacted", "qualified"] as const;

const STAGE_LABELS: Record<string, string> = {
  new: "new",
  contacted: "awaiting call",
  qualified: "qualified",
};

async function getOpenLeadStages(): Promise<{ stages: StageCount[]; total: number }> {
  const grouped = await db.lead.groupBy({
    by: ["stage"],
    where: { stage: { in: [...OPEN_LEAD_STAGES] } },
    _count: { _all: true },
  });

  const stages = grouped
    .map((g) => ({ stage: g.stage, count: g._count._all }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  const total = stages.reduce((sum, s) => sum + s.count, 0);
  return { stages, total };
}

/* ─── Store revenue (current month) ──────────────────────── */

// Product.type values: course | bundle | resource | certification |
// consultation | service | lead. Pluralised for the caption.
const PRODUCT_KIND_LABELS: Record<string, string> = {
  course: "courses",
  bundle: "bundles",
  resource: "resources",
  certification: "certifications",
  consultation: "consultations",
  service: "services",
  lead: "lead offers",
};

function pluralKind(type: string): string {
  return PRODUCT_KIND_LABELS[type] ?? `${type}s`;
}

async function getStoreRevenue(): Promise<{
  cents: number;
  kinds: ProductKindCount[];
}> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  // Store products only (productId set). Lifetime-tier purchases use tierId and
  // belong to memberships, not store revenue.
  const purchases = await db.purchase.findMany({
    where: {
      status: "completed",
      productId: { not: null },
      createdAt: { gte: monthStart },
    },
    select: { amount: true, product: { select: { type: true } } },
  });

  let cents = 0;
  const byKind = new Map<string, number>();
  for (const p of purchases) {
    cents += p.amount;
    const kind = pluralKind(p.product?.type ?? "service");
    byKind.set(kind, (byKind.get(kind) ?? 0) + 1);
  }

  const kinds = Array.from(byKind.entries())
    .map(([kind, count]) => ({ kind, count }))
    .sort((a, b) => b.count - a.count);

  return { cents, kinds };
}

/* ─── Aggregate ──────────────────────────────────────────── */

export async function getOverviewStats(): Promise<OverviewStats> {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [
    totalClients,
    activeSubs,
    mrrAgg,
    openTickets,
    pendingApplications,
    leads7d,
    pipelineNew,
    leadsConverted,
    revenueSeries,
    activeTiers,
    openLeads,
    storeRevenue,
  ] = await Promise.all([
    db.user.count(),
    db.subscription.count({ where: { status: { in: ["active", "trialing"] } } }),
    db.subscription.aggregate({
      where: { status: { in: ["active", "trialing"] } },
      _sum: { amountMinor: true },
    }),
    db.serviceTicket.count({ where: { status: { in: ["pending", "in_progress"] } } }),
    db.enterpriseApplication.count({ where: { status: "pending" } }),
    db.lead.count({ where: { createdAt: { gte: weekAgo } } }),
    db.lead.count({ where: { stage: "new" } }),
    db.lead.count({ where: { convertedToUser: true } }),
    getRevenueSeries(),
    getActiveTiers(),
    getOpenLeadStages(),
    getStoreRevenue(),
  ]);

  return {
    totalClients,
    activeSubs,
    mrrCents: mrrAgg._sum.amountMinor ?? 0,
    openTickets,
    pendingApplications,
    leads7d,
    pipelineNew,
    leadsConverted,
    openLeads: openLeads.total,
    revenueSeries,
    activeTiers,
    openLeadStages: openLeads.stages,
    storeRevenueCents: storeRevenue.cents,
    storeProductKinds: storeRevenue.kinds,
  };
}

/* ─── Caption builders (pure, render-time) ───────────────── */

/** "168 Builder · 31 Elite · 15 Enterprise" from real active-tier counts. */
export function buildTierCaption(tiers: TierCount[]): string | undefined {
  if (tiers.length === 0) return undefined;
  return tiers.map((t) => `${t.count} ${t.name}`).join(" · ");
}

/** "4 in proposal · 3 awaiting call" from real open-lead stages. */
export function buildLeadCaption(stages: StageCount[]): string | undefined {
  if (stages.length === 0) return undefined;
  return stages
    .slice(0, 3)
    .map((s) => `${s.count} ${STAGE_LABELS[s.stage] ?? s.stage}`)
    .join(" · ");
}

/** "2 services · 1 course" from this month's real store-product kinds. */
export function buildStoreCaption(kinds: ProductKindCount[]): string | undefined {
  if (kinds.length === 0) return undefined;
  return kinds
    .slice(0, 3)
    .map((k) => `${k.count} ${k.kind}`)
    .join(" · ");
}

