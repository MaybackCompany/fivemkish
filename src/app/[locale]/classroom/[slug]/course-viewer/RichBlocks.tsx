"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CirclePlay,
  FileText,
  GraduationCap,
} from "lucide-react";
import { sanitizeHtml } from "@/lib/sanitize";
import { localizedPath } from "@/lib/member-navigation";
import type {
  CheatsheetData,
  ContentBlock,
  LessonHeroData,
  RecapData,
  ReferenceData,
  ReferenceKind,
  ReferenceTarget,
  StepGroupData,
  VocabData,
} from "@/app/[locale]/classroom/[slug]/course-viewer/types";

/**
 * Rich block renderers for QU-imported lessons.
 *
 * These reproduce the Quasar University webpage lesson design (the authoritative
 * source is qs-university-webpage-main/.../components/lesson/mdx). The QU JSX is
 * ported here and RETOKENIZED onto our design tokens so it resolves in BOTH our
 * dark and warm-cream light themes:
 *
 *   QU token          OUR token / utility
 *   ─────────────     ───────────────────────────────────────────
 *   foreground        text-foreground            (--text)
 *   ink-2             text-foreground/80         (muted text ramp)
 *   ink-3             text-muted-foreground      (--text-mute, labels)
 *   separator         border-border              (--border, hairline)
 *   brand-soft        bg-[var(--accent-tint)]    (accent wash)
 *   brand-hi          text-accent                (--accent = electric blue)
 *   primary (navy)    bg-accent / text-accent-foreground  (our brand blue badge)
 *   card              bg-card                    (--surface)
 *   secondary         bg-secondary               (--surface-2, chips)
 *
 * We deliberately do NOT copy QU's navy badge / teal accent hexes — the step
 * badge and accent ink use OUR electric-blue brand per house rules. All HTML
 * bodies are sanitized through the same pipeline as the text/callout cases.
 */

/** Shared section eyebrow: mono, uppercase, wide tracking, muted. */
function SectionLabel({ children }: { children: ReactNode }): ReactNode {
  return (
    <p className="font-mono text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
      {children}
    </p>
  );
}

function sanitizedHtmlProps(value: string) {
  return { dangerouslySetInnerHTML: { __html: sanitizeHtml(value) } }; // frontend-design-engineer-ignore unsafe-html -- shared allowlist sanitizer.
}

/* ── LessonHero: breadcrumb eyebrow, large title, lede, calm meta grid ─────── */
function LessonHeroBlock({ data }: { data: LessonHeroData }): ReactNode {
  if (!data.title) return null;
  return (
    <header className="mb-10">
      {data.crumbs && (
        <p className="font-mono text-[0.7rem] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {data.crumbs}
        </p>
      )}
      <h1 className="mt-3 text-[clamp(2rem,5vw,2.75rem)] font-extrabold leading-[1.08] tracking-tight text-foreground">
        {data.title}
      </h1>
      {data.lede && (
        <div
          className="mt-4 max-w-[60ch] text-[1.15rem] leading-relaxed text-foreground/80 [&_strong]:font-semibold [&_strong]:text-foreground"
          {...sanitizedHtmlProps(data.lede)}
        />
      )}
      {data.meta && data.meta.length > 0 && (
        <dl className="mt-8 border-t border-border">
          {data.meta.map((m) => (
            <div
              key={m.label}
              className="grid grid-cols-[minmax(7rem,9rem)_minmax(0,1fr)] gap-4 border-b border-border py-3.5 sm:gap-6"
            >
              <dt className="font-mono text-[0.66rem] font-medium uppercase leading-relaxed tracking-[0.14em] text-muted-foreground">
                {m.label}
              </dt>
              <dd className="max-w-[58ch] text-[0.95rem] leading-relaxed text-foreground">{m.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}

/* ── StepGroup: numbered electric-blue badges on a hairline timeline ───────── */
function StepGroupBlock({ data }: { data: StepGroupData }): ReactNode {
  if (!data.steps || data.steps.length === 0) return null;
  return (
    <ol className="my-9 list-none p-0">
      {data.steps.map((step, i) => {
        const isLast = i === data.steps.length - 1;
        return (
          <li
            key={`${step.num}-${i}`}
            className="relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4"
          >
            <div className="flex flex-col items-center">
              <span className="z-10 flex size-9 items-center justify-center rounded-full bg-accent text-[0.82rem] font-bold tabular-nums text-accent-foreground shadow-sm">
                {step.num}
              </span>
              {!isLast && <span className="mt-2 w-px flex-1 bg-border" aria-hidden />}
            </div>
            <div className="min-w-0 pb-9 pt-1">
              {step.title && (
                <h3 className="mt-0 mb-0 text-[1.15rem] font-semibold leading-snug tracking-tight text-foreground">
                  {step.title}
                </h3>
              )}
              {step.outcome && (
                <p className="mt-2 mb-0 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-tint)] px-3 py-1 text-[0.76rem] font-medium text-accent">
                  <ArrowRight className="size-3.5 shrink-0" aria-hidden />
                  {step.outcome}
                </p>
              )}
              {step.body && (
                <div
                  className="mt-3.5 space-y-4 text-[0.975rem] leading-relaxed [&>*:first-child]:mt-0 prose prose-sm max-w-none dark:prose-invert"
                  {...sanitizedHtmlProps(step.body)}
                />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ── Vocab: term → definition, hairline rows ───────────────────────────────── */
function VocabBlock({ data }: { data: VocabData }): ReactNode {
  if (!data.terms || data.terms.length === 0) return null;
  return (
    <section className="my-7">
      <div className="mb-2">
        <SectionLabel>Vocabulary</SectionLabel>
      </div>
      <dl className="border-t border-border">
        {data.terms.map((it) => (
          <div
            key={it.term}
            className="grid grid-cols-[minmax(7rem,11rem)_minmax(0,1fr)] gap-4 border-b border-border py-3"
          >
            <dt className="font-semibold text-foreground">{it.term}</dt>
            <dd
              className="text-[0.95rem] leading-relaxed text-foreground/80 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
              {...sanitizedHtmlProps(it.def)}
            />
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ── Recap: outcomes you can now do (accent check on a soft card) ──────────── */
function RecapBlock({ data }: { data: RecapData }): ReactNode {
  if (!data.items || data.items.length === 0) return null;
  return (
    <section className="my-8 rounded-2xl border border-border bg-card/60 p-5">
      <div className="mb-3.5">
        <SectionLabel>Recap</SectionLabel>
      </div>
      <ul className="space-y-2.5">
        {data.items.map((item, i) => (
          <li key={i} className="flex items-start gap-2.5 text-[0.95rem] leading-relaxed text-foreground/90">
            <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── Cheatsheet: command → description reference table ─────────────────────── */
function CheatsheetBlock({ data }: { data: CheatsheetData }): ReactNode {
  if (!data.rows || data.rows.length === 0) return null;
  return (
    <section className="my-7 overflow-hidden rounded-2xl border border-border">
      <p className="border-b border-border bg-secondary/50 px-5 py-2.5 font-mono text-[0.66rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {data.title ?? "Cheat sheet"}
      </p>
      <dl className="divide-y divide-[var(--border)]">
        {data.rows.map((r, i) => (
          <div key={`${r.cmd}-${i}`} className="grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)] gap-4 px-5 py-2.5">
            <dt>
              <code className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[0.82em] text-foreground">
                {r.cmd}
              </code>
            </dt>
            <dd
              className="text-[0.9rem] leading-relaxed text-foreground/80 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
              {...sanitizedHtmlProps(r.desc)}
            />
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ── Reference: link cards to other lessons / courses / videos / resources ─── */

const REF_ICON: Record<ReferenceKind, ReactNode> = {
  lesson: <CirclePlay className="size-4" aria-hidden />,
  course: <GraduationCap className="size-4" aria-hidden />,
  video: <CirclePlay className="size-4" aria-hidden />,
  resource: <FileText className="size-4" aria-hidden />,
};

const REF_LABEL: Record<ReferenceKind, string> = {
  lesson: "Lesson",
  course: "Course",
  video: "Video",
  resource: "Resource",
};

/**
 * Resolve where a reference card navigates. Course/lesson links go to the
 * classroom routes; written courses also live under /library/<slug> so we route
 * there when the picker tagged the course written. External videos/resources
 * use their absolute `url`. Returns null when a target is unresolvable (the
 * card then renders inert rather than linking nowhere).
 */
function referenceHref(ref: ReferenceTarget, locale: string): string | null {
  switch (ref.kind) {
    case "lesson":
      if (ref.courseSlug && ref.lessonSlug) {
        return localizedPath(
          locale,
          `/classroom/${ref.courseSlug}?lesson=${encodeURIComponent(ref.lessonSlug)}`
        );
      }
      return ref.url ?? null;
    case "course":
      if (ref.courseSlug) {
        const base = ref.kind === "course" && ref.url === "written" ? "/lessons" : "/classroom";
        return localizedPath(locale, `${base}/${ref.courseSlug}`);
      }
      return ref.url ?? null;
    case "video":
      if (ref.url) return ref.url;
      if (ref.courseSlug && ref.lessonSlug) {
        return localizedPath(
          locale,
          `/classroom/${ref.courseSlug}?lesson=${encodeURIComponent(ref.lessonSlug)}`
        );
      }
      return null;
    case "resource":
      if (ref.url) return ref.url;
      if (ref.id) return localizedPath(locale, `/resources/${ref.id}`);
      return null;
    default:
      return null;
  }
}

function isExternalHref(href: string): boolean {
  return /^https?:\/\//.test(href);
}

function ReferenceBlock({ data }: { data: ReferenceData }): ReactNode {
  const locale = useLocale();
  if (!data.refs || data.refs.length === 0) return null;
  return (
    <section className="my-7" aria-label="References">
      <div className="mb-2.5">
        <SectionLabel>References</SectionLabel>
      </div>
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {data.refs.map((ref, i) => {
          const href = referenceHref(ref, locale);
          const label = REF_LABEL[ref.kind] ?? "Link";
          const icon = REF_ICON[ref.kind] ?? <BookOpen className="size-4" aria-hidden />;
          const inner = (
            <>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[var(--r-ctl)] bg-[var(--accent-tint)] text-accent">
                {icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium text-foreground">
                  {ref.title}
                </span>
                <span className="mt-0.5 inline-flex items-center rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  {label}
                </span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </>
          );
          const cardClass =
            "flex items-center gap-3 rounded-[var(--r-card)] border border-border bg-card px-3.5 py-3 transition-colors hover:border-accent hover:bg-[var(--accent-tint)]";
          if (!href) {
            return (
              <li key={`${ref.kind}-${i}`} className={`${cardClass} opacity-70`}>
                {inner}
              </li>
            );
          }
          if (isExternalHref(href)) {
            return (
              <li key={`${ref.kind}-${i}`}>
                <a href={href} target="_blank" rel="noopener noreferrer" className={cardClass}>
                  {inner}
                </a>
              </li>
            );
          }
          return (
            <li key={`${ref.kind}-${i}`}>
              <Link href={href} className={cardClass}>
                {inner}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Render a rich QU block. Returns null for any non-rich type so the caller
 * (BlockRenderer) can fall through to its own switch for the canonical blocks.
 */
export function RichBlock({ block }: { block: ContentBlock }): ReactNode {
  switch (block.type) {
    case "lesson-hero":
      return <LessonHeroBlock data={block.data as unknown as LessonHeroData} />;
    case "step-group":
      return <StepGroupBlock data={block.data as unknown as StepGroupData} />;
    case "vocab":
      return <VocabBlock data={block.data as unknown as VocabData} />;
    case "recap":
      return <RecapBlock data={block.data as unknown as RecapData} />;
    case "cheatsheet":
      return <CheatsheetBlock data={block.data as unknown as CheatsheetData} />;
    case "reference":
      return <ReferenceBlock data={block.data as unknown as ReferenceData} />;
    default:
      return null;
  }
}

