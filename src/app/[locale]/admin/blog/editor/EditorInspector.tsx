"use client";

import { useEffect, useState } from "react";
import { BLOG_CTAS, META_TITLE_MAX, META_DESC_MIN, META_DESC_MAX, canonicalUrlOk } from "@/lib/blog-qa";
import { BLOG_SLUG_RE } from "@/lib/blog-admin";
import SerpPreview from "../SerpPreview";
import SeoExtras from "./SeoExtras";
import SourcesEditor from "../SourcesEditor";
import { CLUSTERS, PILLARS, type ArticleFull, type SetField } from "./editor-model";

// Right inspector (296px): grouped sections for every non-canvas field.
// Hints are 3-state (bad/warn/ok) and reuse the exact blog-qa thresholds so
// the inspector never disagrees with the publish gate.

type HintTone = "ok" | "warn" | "bad" | "muted";

interface FieldHint {
  tone: HintTone;
  text: string;
}

function metaTitleHint(value: string): FieldHint {
  if (value.trim().length === 0) return { tone: "bad", text: "Required. Google rewrites missing titles unpredictably." };
  if (value.length > META_TITLE_MAX) return { tone: "warn", text: "Will truncate on desktop SERPs." };
  return { tone: "ok", text: "Good length for desktop SERPs." };
}

function metaDescHint(value: string): FieldHint {
  const len = value.trim().length;
  if (len === 0) return { tone: "bad", text: "Missing. Costs CTR on every impression." };
  if (len < META_DESC_MIN) return { tone: "warn", text: `Too short to sell the click. Aim for ${META_DESC_MIN}-${META_DESC_MAX} chars.` };
  if (value.length > META_DESC_MAX) return { tone: "warn", text: "Will truncate in results." };
  return { tone: "ok", text: "Good length. Value-led, one sentence." };
}

function slugHint(value: string): FieldHint {
  if (value.trim().length === 0) return { tone: "bad", text: "Required. e.g. fivem-server-lag-fix" };
  if (!BLOG_SLUG_RE.test(value)) return { tone: "bad", text: "Lowercase letters, numbers and hyphens only." };
  return { tone: "ok", text: "Clean: lowercase, hyphenated." };
}

function canonicalHint(value: string): FieldHint {
  if (!value.trim()) return { tone: "muted", text: "Optional. Empty defaults to the page URL." };
  if (!canonicalUrlOk(value)) return { tone: "bad", text: "Must be an absolute https URL on fivemcoach.com." };
  return { tone: "ok", text: "Valid canonical." };
}

function intentHint(value: string): FieldHint {
  if (value.trim().length >= 8) return { tone: "ok", text: "Primary intent declared." };
  return { tone: "bad", text: "Declare one primary search intent, e.g. fivem server lag." };
}

function relatedCount(json: string): number {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((s) => typeof s === "string" && s.length > 0).length : 0;
  } catch {
    return 0;
  }
}

interface InspFieldProps {
  id: string;
  label: string;
  count?: string;
  countOver?: boolean;
  hint?: FieldHint;
  children: React.ReactNode;
}

function InspField({ id, label, count, countOver, hint, children }: InspFieldProps) {
  return (
    <div className="bos-field">
      <label htmlFor={id}>
        {label}
        {count ? <span className={"bos-char-count" + (countOver ? " over" : "")}>{count}</span> : null}
      </label>
      {children}
      {hint ? (
        <span className={"bos-hint" + (hint.tone !== "muted" ? " " + hint.tone : "")}>{hint.text}</span>
      ) : null}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bos-insp-section">
      <h3 className="bos-insp-title">{title}</h3>
      {children}
    </section>
  );
}

/** Debounce string values so the /og preview is not refetched per keystroke. */
function useDebounced(value: string, ms: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

const OG_DEBOUNCE_MS = 700;

interface EditorInspectorProps {
  editing: ArticleFull;
  set: SetField;
}

export default function EditorInspector({ editing, set }: EditorInspectorProps) {
  // Mirrors the real derivation in the public article page metadata:
  // article.ogImage || /og?title=...&category=...&author=...&readingTime=...
  const ogQuery = useDebounced(
    `/og?title=${encodeURIComponent(editing.title)}&category=${encodeURIComponent(editing.category)}&author=${encodeURIComponent(editing.authorName)}&readingTime=${editing.readingTime}`,
    OG_DEBOUNCE_MS,
  );
  const ogSrc = editing.ogImage.trim() || ogQuery;
  const related = relatedCount(editing.relatedSlugsJson);

  return (
    <aside className="bos-card bos-ed-inspector" aria-label="Article settings">
      <Section title="Metadata">
        <div className="bos-col" style={{ gap: 12 }}>
          <InspField
            id="ed-meta-title"
            label="Meta title"
            count={`${editing.metaTitle.length}/${META_TITLE_MAX}`}
            countOver={editing.metaTitle.length > META_TITLE_MAX}
            hint={metaTitleHint(editing.metaTitle)}
          >
            <input
              id="ed-meta-title"
              className="bos-input"
              value={editing.metaTitle}
              onChange={(e) => set("metaTitle", e.target.value)}
            />
          </InspField>
          <InspField
            id="ed-meta-desc"
            label="Meta description"
            count={`${editing.metaDescription.length}/${META_DESC_MAX}`}
            countOver={editing.metaDescription.length > META_DESC_MAX}
            hint={metaDescHint(editing.metaDescription)}
          >
            <textarea
              id="ed-meta-desc"
              className="bos-textarea"
              rows={3}
              value={editing.metaDescription}
              onChange={(e) => set("metaDescription", e.target.value)}
            />
          </InspField>
          <InspField id="ed-slug" label="URL slug" hint={slugHint(editing.slug)}>
            <input
              id="ed-slug"
              className="bos-input bos-mono"
              style={{ fontSize: 12 }}
              value={editing.slug}
              onChange={(e) => set("slug", e.target.value)}
            />
          </InspField>
          <InspField id="ed-canonical" label="Canonical URL" hint={canonicalHint(editing.canonicalUrl)}>
            <input
              id="ed-canonical"
              className="bos-input bos-mono"
              style={{ fontSize: 12 }}
              placeholder="https://fivemcoach.com/blog/..."
              value={editing.canonicalUrl}
              onChange={(e) => set("canonicalUrl", e.target.value)}
            />
          </InspField>
          <InspField id="ed-intent" label="Target query theme" hint={intentHint(editing.targetQueryTheme)}>
            <input
              id="ed-intent"
              className="bos-input"
              value={editing.targetQueryTheme}
              onChange={(e) => set("targetQueryTheme", e.target.value)}
            />
          </InspField>
        </div>
      </Section>

      <Section title="Search appearance">
        <SerpPreview
          slug={editing.slug}
          metaTitle={editing.metaTitle}
          metaDescription={editing.metaDescription}
        />
      </Section>

      <Section title="Social share preview">
        <div className="bos-social-card">
          {/* Plain img on purpose: /og is a dynamic ImageResponse endpoint. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ogSrc} alt="Social share image preview, 1200 by 630" width={1200} height={630} />
          <div className="bos-social-body">
            <div className="bos-social-domain">fivemcoach.com</div>
            <div className="bos-social-title">{editing.metaTitle || editing.title || "Untitled article"}</div>
            <div className="bos-social-desc bos-ellipsis">
              {editing.metaDescription || "Set a meta description to control this text."}
            </div>
          </div>
        </div>
        <p className="bos-tip" style={{ marginTop: 8 }}>
          {editing.ogImage.trim()
            ? "Using the custom OG image URL from Media."
            : "Generated live by /og from title, category, author and reading time."}
        </p>
      </Section>

      <Section title="Schema & density">
        <SeoExtras
          keyword={editing.targetQueryTheme}
          body={[editing.quickAnswer, editing.bodyMd, editing.commonMistakesMd].join("\n")}
          title={editing.title}
          metaTitle={editing.metaTitle}
          metaDescription={editing.metaDescription}
          slug={editing.slug}
          authorName={editing.authorName}
          heroImage={editing.heroImage}
          ogImage={editing.ogImage}
        />
      </Section>

      <Section title="Classification">
        <div className="bos-col" style={{ gap: 12 }}>
          <InspField id="ed-cluster" label="Cluster">
            <select
              id="ed-cluster"
              className="bos-select"
              value={editing.cluster}
              onChange={(e) => set("cluster", e.target.value)}
            >
              {CLUSTERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </InspField>
          <InspField id="ed-pillar" label="Parent pillar">
            <select
              id="ed-pillar"
              className="bos-select"
              value={editing.pillarPath}
              onChange={(e) => set("pillarPath", e.target.value)}
            >
              <option value="">(none)</option>
              {PILLARS.map((p) => (
                <option key={p} value={p}>
                  {p.replace("/learn/", "")}
                </option>
              ))}
            </select>
          </InspField>
          <InspField id="ed-funnel" label="Funnel stage">
            <select
              id="ed-funnel"
              className="bos-select"
              value={editing.funnelStage}
              onChange={(e) => set("funnelStage", e.target.value)}
            >
              <option value="tofu">TOFU, learn</option>
              <option value="mofu">MOFU, compare</option>
              <option value="bofu">BOFU, buy</option>
            </select>
          </InspField>
          <InspField id="ed-cta" label="Primary CTA">
            <select
              id="ed-cta"
              className="bos-select"
              value={editing.primaryCta}
              onChange={(e) => set("primaryCta", e.target.value)}
            >
              {Object.entries(BLOG_CTAS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </InspField>
          <InspField id="ed-cta2" label="Secondary CTA">
            <select
              id="ed-cta2"
              className="bos-select"
              value={editing.secondaryCta}
              onChange={(e) => set("secondaryCta", e.target.value)}
            >
              <option value="">(none)</option>
              {Object.entries(BLOG_CTAS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </InspField>
          <InspField
            id="ed-sticky"
            label="Sticky purchase bar"
            hint={{ tone: "muted", text: "Bar at the bottom while reading." }}
          >
            <select
              id="ed-sticky"
              className="bos-select"
              value={editing.stickyCtaMode}
              onChange={(e) => set("stickyCtaMode", e.target.value)}
            >
              <option value="plans">Plans checkout (default)</option>
              <option value="custom">Custom link</option>
              <option value="off">Off</option>
            </select>
          </InspField>
          {editing.stickyCtaMode === "custom" && (
            <>
              <InspField id="ed-sticky-label" label="Sticky bar label">
                <input
                  id="ed-sticky-label"
                  className="bos-input"
                  placeholder="Get the launch checklist"
                  value={editing.stickyCtaLabel}
                  onChange={(e) => set("stickyCtaLabel", e.target.value)}
                />
              </InspField>
              <InspField id="ed-sticky-href" label="Sticky bar link">
                <input
                  id="ed-sticky-href"
                  className="bos-input"
                  placeholder="/checkout?tier=elite or /store"
                  value={editing.stickyCtaHref}
                  onChange={(e) => set("stickyCtaHref", e.target.value)}
                />
              </InspField>
            </>
          )}
          <InspField id="ed-category" label="Category" hint={{ tone: "muted", text: "Card label on the public blog." }}>
            <input
              id="ed-category"
              className="bos-input"
              value={editing.category}
              onChange={(e) => set("category", e.target.value)}
            />
          </InspField>
          <InspField
            id="ed-related"
            label="Related slugs (JSON)"
            hint={
              related >= 2
                ? { tone: "ok", text: `${related} related posts linked.` }
                : { tone: "warn", text: 'At least 2 to publish, e.g. ["slug-one","slug-two"]' }
            }
          >
            <textarea
              id="ed-related"
              className="bos-textarea bos-mono"
              style={{ fontSize: 12 }}
              rows={2}
              value={editing.relatedSlugsJson}
              onChange={(e) => set("relatedSlugsJson", e.target.value)}
            />
          </InspField>
        </div>
      </Section>

      <Section title="People">
        <div className="bos-col" style={{ gap: 12 }}>
          <InspField id="ed-author" label="Author">
            <input
              id="ed-author"
              className="bos-input"
              value={editing.authorName}
              onChange={(e) => set("authorName", e.target.value)}
            />
          </InspField>
          <InspField id="ed-author-role" label="Author role">
            <input
              id="ed-author-role"
              className="bos-input"
              value={editing.authorRole}
              onChange={(e) => set("authorRole", e.target.value)}
            />
          </InspField>
          <InspField id="ed-reviewer" label="Reviewer" hint={{ tone: "muted", text: "Recommended for technical guides." }}>
            <input
              id="ed-reviewer"
              className="bos-input"
              value={editing.reviewerName}
              onChange={(e) => set("reviewerName", e.target.value)}
            />
          </InspField>
          <InspField id="ed-reviewer-role" label="Reviewer role">
            <input
              id="ed-reviewer-role"
              className="bos-input"
              value={editing.reviewerRole}
              onChange={(e) => set("reviewerRole", e.target.value)}
            />
          </InspField>
        </div>
      </Section>

      <Section title="Media">
        <div className="bos-col" style={{ gap: 12 }}>
          <InspField id="ed-hero" label="Hero image URL">
            <input
              id="ed-hero"
              className="bos-input bos-mono"
              style={{ fontSize: 12 }}
              value={editing.heroImage}
              onChange={(e) => set("heroImage", e.target.value)}
            />
          </InspField>
          <InspField id="ed-og" label="OG image URL" hint={{ tone: "muted", text: "Empty uses the generated /og image." }}>
            <input
              id="ed-og"
              className="bos-input bos-mono"
              style={{ fontSize: 12 }}
              value={editing.ogImage}
              onChange={(e) => set("ogImage", e.target.value)}
            />
          </InspField>
          <InspField id="ed-video" label="Video URL" hint={{ tone: "muted", text: "Optional embed." }}>
            <input
              id="ed-video"
              className="bos-input bos-mono"
              style={{ fontSize: 12 }}
              value={editing.videoUrl}
              onChange={(e) => set("videoUrl", e.target.value)}
            />
          </InspField>
        </div>
      </Section>

      <Section title="FAQ">
        <InspField
          id="ed-faq"
          label="FAQ (JSON)"
          hint={{ tone: "muted", text: '[{"q":"...","a":"..."}]' }}
        >
          <textarea
            id="ed-faq"
            className="bos-textarea bos-mono"
            style={{ fontSize: 12 }}
            rows={3}
            value={editing.faqJson}
            onChange={(e) => set("faqJson", e.target.value)}
          />
        </InspField>
      </Section>

      <Section title="Conversion blocks">
        <div className="bos-col" style={{ gap: 12 }}>
          <InspField
            id="ed-steps"
            label="Step-by-step flow"
            hint={{ tone: "muted", text: 'One step per line: "1. Title — detail". Empty = hidden.' }}
          >
            <textarea
              id="ed-steps"
              className="bos-textarea"
              rows={3}
              placeholder={"1. Audit the stack — run X-Ray before touching configs\n2. Pick a framework — match it to your build"}
              value={editing.stepsMd}
              onChange={(e) => set("stepsMd", e.target.value)}
            />
          </InspField>
          <InspField
            id="ed-pricing"
            label="Pricing table (JSON)"
            hint={{ tone: "muted", text: '{"heading","sub","tiers":[{"name","price","period","features":[],"hot","flag"}]}. Empty [] = hidden.' }}
          >
            <textarea
              id="ed-pricing"
              className="bos-textarea bos-mono"
              style={{ fontSize: 12 }}
              rows={3}
              value={editing.pricingJson}
              onChange={(e) => set("pricingJson", e.target.value)}
            />
          </InspField>
          <InspField
            id="ed-magnet"
            label="Lead magnet (JSON)"
            hint={{ tone: "muted", text: '{"title","blurb","button","magnet"}. Captures to /api/leads. Empty {} = hidden.' }}
          >
            <textarea
              id="ed-magnet"
              className="bos-textarea bos-mono"
              style={{ fontSize: 12 }}
              rows={3}
              value={editing.leadMagnetJson}
              onChange={(e) => set("leadMagnetJson", e.target.value)}
            />
          </InspField>
        </div>
      </Section>

      <Section title="Sources">
        <SourcesEditor value={editing.sourcesJson} onChange={(v) => set("sourcesJson", v)} />
      </Section>

      <Section title="Settings">
        <div className="bos-insp-row">
          <span>noindex (hide from search)</span>
          <button
            type="button"
            role="switch"
            aria-checked={editing.noindex}
            aria-label="noindex, keep out of search engines"
            className="bos-switch"
            data-on={String(editing.noindex)}
            onClick={() => set("noindex", !editing.noindex)}
          />
        </div>
        <div style={{ marginTop: 10 }}>
          <InspField id="ed-reading-time" label="Reading time (min)">
            <input
              id="ed-reading-time"
              type="number"
              min={1}
              max={60}
              className="bos-input"
              value={editing.readingTime}
              onChange={(e) => set("readingTime", Number(e.target.value) || 5)}
            />
          </InspField>
        </div>
      </Section>
    </aside>
  );
}

