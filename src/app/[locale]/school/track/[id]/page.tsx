export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { PATHS, isFreeLesson, tierCounts, type Module, type LessonTier } from "@/lib/curriculum";
import { FreshBadge } from "@/components/fqs/fresh-badge";
import { SiteFooter } from "@/components/fqs/site-footer";
import { ModuleAiCopy } from "@/components/fqs/ai-copy";
import { normalizeLocale, pageAlternates } from "@/lib/seo-meta";
import { schoolViewerAccess } from "../../gate";
import { localePathPrefix } from "@/i18n/config";

// Only two tracks are exposed: A (server) and B (scripts). Track C
// ("gameworld") is merged into B — its modules are appended after B's.
const TRACK_LETTER: Record<string, string> = { server: "A", scripts: "B" };
const EXPOSED_TRACKS = ["server", "scripts"] as const;

// Non-core lessons carry a small tier tag so the core spine reads clearly and
// the optional/advanced/reference material is visibly skippable.
const TIER_BADGE: Record<Exclude<LessonTier, "core">, string> = {
  optional: "OPTIONAL",
  advanced: "ADVANCED",
  reference: "REFERENCE",
};

export function generateStaticParams() {
  return EXPOSED_TRACKS.map((id) => ({ id }));
}

/** Resolve a track id to its (possibly merged) module list + metadata. */
function resolveTrack(id: string): {
  id: string;
  title: string;
  desc: string;
  startIf: string;
  firstProof: string;
  modules: Module[];
} | null {
  const t = PATHS.find((p) => p.id === id);
  if (!t) return null;
  if (id === "scripts") {
    // B absorbs C: append gameworld modules after scripts modules.
    const c = PATHS.find((p) => p.id === "gameworld");
    return {
      id: t.id,
      title: t.title,
      desc: t.desc,
      startIf: t.startIf,
      firstProof: t.firstProof,
      modules: [...t.modules, ...(c ? c.modules : [])],
    };
  }
  return {
    id: t.id,
    title: t.title,
    desc: t.desc,
    startIf: t.startIf,
    firstProof: t.firstProof,
    modules: t.modules,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, id } = await params;
  const locale = normalizeLocale(rawLocale);
  const t = resolveTrack(id);
  if (!t) return { title: "Track not found · FiveM School" };
  return {
    title: `${t.title} · Track ${TRACK_LETTER[t.id]} · FiveM School`,
    description: t.desc,
    alternates: pageAlternates(locale, `/school/track/${id}`),
  };
}

export default async function TrackPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const access = await schoolViewerAccess();

  // Track C is merged into B — bounce its standalone URL to scripts.
  if (id === "gameworld") {
    notFound();
  }
  const t = resolveTrack(id);
  if (!t || !(EXPOSED_TRACKS as readonly string[]).includes(t.id)) notFound();

  const base = `${localePathPrefix(locale)}/school`;
  const letter = TRACK_LETTER[t.id];
  const counts = tierCounts(t.id);
  const firstSlug = t.modules[0]?.lessons[0]?.slug;

  return (
    <>
      <main className="wrap" style={{ paddingTop: 56, paddingBottom: 80 }}>
        <div style={{ maxWidth: 780 }}>
          <div className="eyebrow" style={{ marginBottom: 14 }}>
            TRACK {letter} <span className="sep">·</span> {counts.core} CORE <span className="sep">·</span>{" "}
            {counts.extra} OPTIONAL &amp; ADVANCED <span className="sep">·</span> <FreshBadge compact />
          </div>
          <h1 className="fqs-h" style={{ fontSize: "clamp(34px, 5vw, 52px)" }}>
            {t.title}
          </h1>
          <p style={{ fontSize: 18, color: "var(--fg-2)", margin: "18px 0 6px" }}>{t.desc}</p>
          <p style={{ fontSize: 15, color: "var(--muted)", margin: "0 0 26px" }}>
            <strong style={{ color: "var(--fg-2)" }}>For:</strong> {t.startIf}
            <strong style={{ color: "var(--fg-2)", marginLeft: 8 }}>You finish with:</strong> {t.firstProof}
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            {firstSlug ? (
              <Link className="btn btn-primary" href={base + "/lessons/" + firstSlug}>
                Start at Step 1 <ArrowRight size={16} />
              </Link>
            ) : null}
            {/* Bridge to the classroom: the Make a FiveM Server video course.
                Server-owner track only — it's the matching destination. The
                developer track has no dev-specific course yet, so it omits the
                button rather than send devs to a server-owner course. */}
            {t.id === "server" ? (
              <Link className="btn" href={`${localePathPrefix(locale)}/classroom/make-a-fivem-server`}>
                Watch the video course
              </Link>
            ) : null}
          </div>
        </div>

        <div style={{ maxWidth: 780, marginTop: 50 }}>
          {t.modules.map((m, mi) => (
            <section key={m.num} style={{ marginBottom: 36 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  borderBottom: "1px solid var(--hairline)",
                  paddingBottom: 10,
                  marginBottom: 6,
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <h2 className="fqs-h" style={{ fontSize: 20 }}>
                  <span className="eyebrow" style={{ marginRight: 12 }}>
                    MODULE {String(mi + 1).padStart(2, "0")}
                  </span>
                  {m.title}
                </h2>
                {/* The original track id owns this module's AI context payload. */}
                <ModuleAiCopy trackId={m.num.startsWith("C") ? "gameworld" : t.id} moduleNum={m.num} />
              </div>
              {m.lessons.map((l, li) => {
                const free = isFreeLesson(l.slug);
                const locked = !access.isMember && !free;
                const showFree = !access.isMember && free;
                return (
                  <Link key={l.slug} className="lesson-row" href={base + "/lessons/" + l.slug}>
                    <span className="lr-num">{String(li + 1).padStart(2, "0")}</span>
                    <span className="lr-title">
                      {l.title}
                      {l.tier !== "core" ? (
                        <span className="lock" style={{ color: "var(--muted)" }}>
                          {TIER_BADGE[l.tier]}
                        </span>
                      ) : null}
                      {showFree ? (
                        <span className="lock" style={{ color: "var(--accent-strong)" }}>
                          FREE
                        </span>
                      ) : null}
                    </span>
                    <span className="lr-time">{l.tag}</span>
                    {locked ? (
                      <Lock size={14} strokeWidth={2} className="tick" aria-label="Members only" />
                    ) : (
                      <span className="tick" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </Link>
                );
              })}
            </section>
          ))}
        </div>
        <SiteFooter />
      </main>
    </>
  );
}

