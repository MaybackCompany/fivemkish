import type { Metadata } from "next";
import { getAllResources } from "./[slug]/content";
import { ResourceList } from "./ResourceList";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { isUserPath, normalizePath, type UserPath } from "@/lib/user-path";
import { DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, pageAlternates } from "@/lib/seo-meta";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Quick-win Guides | FiveM Coach",
    description:
      "Step-by-step playbooks for FiveM server creators and script creators. Built by the team behind 60,000+ Quasar Store scripts.",
    alternates: pageAlternates(locale, "/resources"),
    openGraph: {
      title: "Quick-win Guides | FiveM Coach",
      description:
        "Step-by-step playbooks for FiveM server creators and script creators.",
      url: localeUrl(locale, "/resources"),
      type: "website",
      images: defaultOgImages("Quick-win Guides | FiveM Coach"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function ResourcesIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const resources = getAllResources();

  // Pre-select the user's chosen path if signed in. Falls back to "all".
  // Legacy "entrepreneur" rows silently normalize to "developer".
  let userPath: UserPath | null = null;
  let userName: string | null = null;
  const session = await getSession();
  if (session?.user?.id) {
    const u = await db.user.findUnique({
      where: { id: session.user.id },
      select: { selectedPath: true, displayName: true },
    });
    const raw = u?.selectedPath ?? null;
    userPath = raw && (isUserPath(raw) || raw === "entrepreneur") ? normalizePath(raw) : null;
    userName = u?.displayName ?? null;
  }

  return (
    <div className="min-h-screen">

      <main className="mx-auto max-w-5xl px-6 pt-10 pb-16 sm:pt-14 sm:pb-20">
        <header className="mb-10 max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-wider text-accent mb-3">
            Quick-win guides
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground mb-3">
            {userName
              ? `${userName}, here is your shortcut.`
              : "Step-by-step playbooks. Real outcomes."}
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            Nine focused guides from the team behind 60,000+ Quasar Store scripts and 6 consecutive Tebex Legends Awards. Pick one. Ship it this week.
          </p>
        </header>

        <ResourceList resources={resources} initialPath={userPath} locale={locale} />
      </main>
    </div>
  );
}

