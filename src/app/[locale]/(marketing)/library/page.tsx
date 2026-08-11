import type { Metadata } from "next";
import Link from "next/link";
import { Lock, ArrowUpRight, FileText, LinkIcon, LayoutTemplate } from "lucide-react";

import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { isAdminSession } from "@/lib/access-control";
import { canAccessResourceSync, getGrantedProductIds } from "@/lib/resource-access";
import { localizedPath } from "@/lib/member-navigation";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates } from "@/lib/seo-meta";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const publishedResources = await db.resource.count({ where: { published: true } }).catch(() => 0);
  return {
    title: "Resource Library | FiveM Coach",
    description: "Downloadable templates, links, and resources for FiveM server creators.",
    alternates: pageAlternates(locale, "/library"),
    // Temporarily suppressed while empty: noindex but FOLLOW, so link equity
    // still flows and the page re-enters the index once resources publish.
    ...(publishedResources === 0 ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: "FiveM Resource Library",
      description: "Downloadable templates, links, and resources for FiveM server creators.",
      images: defaultOgImages("FiveM Resource Library"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

const KIND_META: Record<string, { label: string; Icon: typeof LinkIcon }> = {
  link: { label: "Link", Icon: LinkIcon },
  template: { label: "Template", Icon: LayoutTemplate },
  file: { label: "File", Icon: FileText },
};

interface TierInfo {
  name: string;
  permissionLevel: number;
  price: number;
  yearlyPrice: number | null;
}

function formatPrice(cents: number): string {
  const dollars = cents / 100;
  return dollars % 1 === 0 ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

/** Cheapest monthly-equivalent price for a tier (yearly billing when lower). */
function lowestMonthlyMinor(tier: TierInfo): number {
  return tier.yearlyPrice ? Math.min(tier.price, Math.round(tier.yearlyPrice / 12)) : tier.price;
}

export default async function ResourceLibraryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await getSession();
  const admin = await isAdminSession(session);
  const [resources, tiers, granted] = await Promise.all([
    db.resource.findMany({
      where: { published: true },
      orderBy: [{ position: "asc" }, { createdAt: "desc" }],
      include: { category: true },
    }),
    db.subscriptionTier.findMany({
      select: { name: true, permissionLevel: true, price: true, yearlyPrice: true },
      orderBy: { permissionLevel: "asc" },
    }),
    getGrantedProductIds(session?.user?.id),
  ]);

  const tierFor = (lvl: number): TierInfo | undefined =>
    tiers.find((t) => t.permissionLevel === lvl);
  const tierName = (lvl: number) =>
    tierFor(lvl)?.name ?? (lvl <= 1 ? "Free members" : `Tier ${lvl}`);

  // Group by category, preserving the position-sorted order within and across groups.
  const groups = new Map<string, { name: string; emoji: string | null; items: typeof resources }>();
  for (const r of resources) {
    const key = r.category?.id ?? "general";
    const group = groups.get(key);
    if (group) {
      group.items.push(r);
    } else {
      groups.set(key, {
        name: r.category?.name ?? "General",
        emoji: r.category?.emoji ?? null,
        items: [r],
      });
    }
  }

  return (
    <div className="min-h-screen">

      <main className="mx-auto max-w-6xl px-6 pt-10 pb-16 sm:pt-14 sm:pb-20">
        <header className="mb-10 max-w-2xl">
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-accent">Resource library</p>
          <h1 className="mb-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Templates, tools, and downloads.
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Practical resources for building, launching, and selling your FiveM server. Unlocks scale with your plan.
          </p>
        </header>

        {resources.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
            No resources published yet. Check back soon.
          </p>
        ) : (
          <div className="space-y-10">
            {[...groups.values()].map((group) => (
              <section key={group.name}>
                <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.emoji ? `${group.emoji} ${group.name}` : group.name}
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((r) => {
                    const unlocked = canAccessResourceSync(session, r, admin, granted);
                    const kind = KIND_META[r.kind] ?? KIND_META.link;
                    const KindIcon = kind.Icon;
                    const tier = unlocked ? undefined : tierFor(r.permissionLevel);
                    const unlockMinor = tier ? lowestMonthlyMinor(tier) : 0;
                    return (
                      <article
                        key={r.id}
                        className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-accent/40"
                      >
                        {/* Locked cards recede to 70% so state reads at grid-scan distance */}
                        <div className={unlocked ? undefined : "opacity-70"}>
                          <div className="mb-3 flex items-center justify-between">
                            {/* Category lives in the group header; the chip carries the kind */}
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                              <KindIcon className="h-3.5 w-3.5" aria-hidden="true" />
                              {kind.label}
                            </span>
                            {!unlocked ? <Lock className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> : null}
                          </div>

                          <h3 className="text-base font-semibold text-foreground">{r.title}</h3>
                          {r.description ? (
                            <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{r.description}</p>
                          ) : null}
                        </div>

                        <div className="mt-4 flex-1" />

                        {unlocked ? (
                          <a
                            href={`/api/resources/${r.id}/access`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover"
                          >
                            Open
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                          </a>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-muted-foreground">
                              {tier && unlockMinor > 0
                                ? `Unlock with ${tier.name} from ${formatPrice(unlockMinor)}/mo`
                                : `Requires ${tierName(r.permissionLevel)}`}
                            </span>
                            <Link
                              href={localizedPath(locale, "/pricing")}
                              className="inline-flex h-9 items-center justify-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-accent/40 hover:text-accent"
                            >
                              Upgrade
                            </Link>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

