import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ComponentType } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { HubContent } from "./hub-content";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

interface HubManifestItem {
  route: string;
  title: string;
  description: string;
  sourcePath: string;
  toc: Array<{ href: string; label: string }>;
}

interface HubPageProps {
  params: Promise<{ slug?: string[] }>;
}

const contentDir = path.join(process.cwd(), "content", "hubs");

// Member-gated hub sections render thin shells to logged-out crawlers; keep
// them out of the index (same rule as the paid-lesson noindex in
// school/lessons/[slug]). Public sections stay indexable.
const memberGatedSections = new Set(["guides", "cheatsheets", "templates", "toolbox"]);

async function readManifest(): Promise<HubManifestItem[]> {
  const source = await readFile(path.join(contentDir, "manifest.json"), "utf8");
  return JSON.parse(source) as HubManifestItem[];
}

function routeFor(section: string, slug: string[] = []) {
  return `/${[section, ...slug].filter(Boolean).join("/")}`;
}

async function getHubItem(route: string): Promise<HubManifestItem | undefined> {
  const manifest = await readManifest();
  return manifest.find((item) => item.route === route);
}

async function readHubHtml(route: string): Promise<string> {
  return readFile(path.join(contentDir, `${route.slice(1)}.html`), "utf8");
}

export async function generateHubMetadata(section: string, { params }: HubPageProps): Promise<Metadata> {
  const { slug = [] } = await params;
  const item = await getHubItem(routeFor(section, slug));

  if (!item) {
    return { title: "Page not found · FiveM School" };
  }

  return {
    title: item.title,
    description: item.description || undefined,
    ...(memberGatedSections.has(section) ? { robots: NOINDEX_ROBOTS } : {}),
  };
}

/**
 * Renders a hub page (cheatsheets / templates / resources / starter-kit /
 * expansion / server). Ported from quasar-next; the standalone SiteNav/SiteFooter
 * are dropped because this renders inside the /school layout, which already
 * carries the member Navbar. Content stays scoped under `.fqs`.
 *
 * Prefers a migrated MDX hub; falls back to the legacy injected HTML (the
 * starter-kit day labs) with the WASM Lua lab runtime.
 */
export async function HubRoutePage({ section, params }: HubPageProps & { section: string }) {
  const { slug = [] } = await params;
  const route = routeFor(section, slug);
  const item = await getHubItem(route);

  if (!item) {
    notFound();
  }

  let MdxContent: ComponentType | null = null;
  try {
    const mod = await import(`../../content/hubs/${route.slice(1)}.mdx`);
    MdxContent = mod.default as ComponentType;
  } catch {
    MdxContent = null;
  }

  if (MdxContent) {
    return (
      <div className="fqs">
        <main className="wrap" style={{ paddingTop: 48, paddingBottom: 80 }}>
          <article className="prose" style={{ maxWidth: 760 }}>
            <MdxContent />
          </article>
        </main>
      </div>
    );
  }

  const html = await readHubHtml(route);

  return (
    <div className="fqs">
      <link rel="stylesheet" href="/assets/lab/lab.css" />
      <HubContent html={html} route={route} />
    </div>
  );
}

