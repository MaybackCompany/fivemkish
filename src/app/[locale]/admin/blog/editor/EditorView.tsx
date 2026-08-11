"use client";

import Link from "next/link";
import "../../../(marketing)/blog/blog-os.css";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { runQaChecks, canPublish, type QaCheck } from "@/lib/blog-qa";
import {
  EMPTY_ARTICLE,
  countWords,
  isoToLocalInput,
  localInputToIso,
  parseOutline,
  readingMinutes,
  type ArticleFull,
  type OutlineHeading,
  type SetField,
} from "./editor-model";
import { StatusBadge } from "../bos-ui";
import { AutoGrowArea, EdIcon } from "./editor-ui";
import EditorRail, { type ContentScore } from "./EditorRail";
import EditorInspector from "./EditorInspector";
import BlockEditor from "./BlockEditor";
import { parseBlocks } from "@/lib/blog-blocks/types";

// Editor view: the design's 3-pane editor chrome (rail / document canvas /
// inspector) around our existing form-based editing. Every API call and the
// QA publish gate are identical to BlogAdminClient: same payload shape via
// the articleInputFromBody contract, publishing blocked client- AND
// server-side until hard QA rules pass.

type MdKey =
  | "quickAnswer"
  | "bodyMd"
  | "checklistMd"
  | "tableMd"
  | "commonMistakesMd"
  | "quasarOpinionMd";

interface CanvasSection {
  key: MdKey;
  tag: string;
  hint: string;
  minHeight: number;
}

const CANVAS_SECTIONS: readonly CanvasSection[] = [
  { key: "quickAnswer", tag: "Quick answer", hint: "The real answer, shown at the top", minHeight: 88 },
  { key: "bodyMd", tag: "Body, markdown", hint: "h2/h3, tables, lists, links", minHeight: 320 },
  { key: "checklistMd", tag: "Checklist", hint: "Markdown list, 3+ items", minHeight: 88 },
  { key: "tableMd", tag: "Comparison table", hint: "Markdown table", minHeight: 88 },
  { key: "commonMistakesMd", tag: "Common mistakes", hint: "Real mistakes owners make", minHeight: 88 },
  { key: "quasarOpinionMd", tag: "Quasar opinion", hint: "Original stance, required", minHeight: 88 },
];

/** Clearance for the sticky admin chrome + Blog OS topbar when jumping. */
const JUMP_OFFSET_PX = 150;
const NOTICE_TIMEOUT_MS = 3500;

/** Insert-block snippets for the body toolbar; rendered by the shortcode
    pipeline in src/lib/markdown.ts (and previewed on the public article). */
const BODY_BLOCKS: readonly { label: string; snippet: string }[] = [
  { label: "H2", snippet: "\n## Section title\n\n" },
  { label: "Pull quote", snippet: "\n:::quote Quasar Team\nThe quote text goes here.\n:::\n\n" },
  { label: "Stat", snippet: "\n:::stat 60,000+ | scripts sold by Quasar Store\n\n" },
  { label: "Note", snippet: "\n:::note\nKey detail readers should not miss.\n:::\n\n" },
  { label: "Warning", snippet: "\n:::warn\nThe mistake that costs server owners money.\n:::\n\n" },
  { label: "CTA box", snippet: "\n:::cta Get your server plan | /checkout?tier=elite&billing=yearly\nOne sentence on what they get.\n:::\n\n" },
  { label: "Table", snippet: "\n| Option | Best for | Price |\n| --- | --- | --- |\n| A | ... | ... |\n| B | ... | ... |\n\n" },
  { label: "Image", snippet: "\n![Describe the image for screen readers](https://)\n\n" },
];

interface EditorViewProps {
  initial: ArticleFull | null;
}

export default function EditorView({ initial }: EditorViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [editing, setEditing] = useState<ArticleFull>(initial ?? { ...EMPTY_ARTICLE });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [converting, setConverting] = useState(false);

  const titleZoneRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const checks: QaCheck[] = useMemo(() => runQaChecks(editing), [editing]);
  const publishable = useMemo(() => canPublish(checks), [checks]);
  const outline = useMemo(() => parseOutline(editing.bodyMd), [editing.bodyMd]);

  // Block mode: a converted article (non-empty blocksJson) opens the Blog OS
  // block editor instead of the markdown surface. The markdown columns remain
  // as backup; an empty block array keeps the markdown editor as the fallback.
  const blocks = useMemo(() => parseBlocks(editing.blocksJson), [editing.blocksJson]);
  const blockMode = blocks.length > 0;

  const score: ContentScore = useMemo(() => {
    const passed = checks.filter((c) => c.pass).length;
    const value = checks.length ? Math.round((passed / checks.length) * 100) : 0;
    const words = countWords(editing);
    return {
      value,
      tone: publishable ? "ok" : value >= 60 ? "warn" : "bad",
      words,
      minutes: readingMinutes(words),
      passed,
      total: checks.length,
      blocking: checks.filter((c) => c.level === "hard" && !c.pass).length,
    };
  }, [checks, editing, publishable]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), NOTICE_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [notice]);

  const set: SetField = useCallback((key, value) => {
    setEditing((e) => ({ ...e, [key]: value }));
  }, []);

  // Preview the body through the real public rendering pipeline.
  const togglePreview = useCallback(async () => {
    if (previewHtml !== null) {
      setPreviewHtml(null);
      return;
    }
    setPreviewBusy(true);
    try {
      const res = await fetch("/api/admin/blog/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ md: editing.bodyMd }),
      });
      const j = (await res.json()) as { html?: string };
      setPreviewHtml(j.html ?? "");
    } catch {
      setError("Preview failed; check your connection.");
    } finally {
      setPreviewBusy(false);
    }
  }, [previewHtml, editing.bodyMd]);

  // Insert a block snippet at the body cursor (end of text when unfocused).
  const insertBlock = useCallback((snippet: string) => {
    const area = bodyRef.current;
    setEditing((e) => {
      const at = area ? area.selectionStart : e.bodyMd.length;
      const next = e.bodyMd.slice(0, at) + snippet + e.bodyMd.slice(at);
      requestAnimationFrame(() => {
        if (!area) return;
        area.focus();
        const pos = at + snippet.length;
        area.setSelectionRange(pos, pos);
      });
      return { ...e, bodyMd: next };
    });
  }, []);

  // Save flow: identical request shapes to BlogAdminClient (PUT for existing,
  // POST for new). A fresh article rewrites /editor/new -> /editor/[id].
  const save = useCallback(
    async (statusOverride?: string) => {
      setBusy(true);
      setError(null);
      const payload = { ...editing, status: statusOverride ?? editing.status };
      try {
        const res = editing.id
          ? await fetch(`/api/admin/blog/${editing.id}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            })
          : await fetch("/api/admin/blog", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || "Save failed");
          return;
        }
        const saved = data.article ?? data;
        const wasNew = !editing.id;
        setEditing({ ...EMPTY_ARTICLE, ...saved });
        if (wasNew && saved.id) {
          window.history.replaceState(null, "", pathname.replace(/\/new$/, `/${saved.id}`));
        }
        setNotice(
          statusOverride === "published"
            ? "Published"
            : statusOverride === "scheduled"
              ? "Scheduled"
              : statusOverride === "archived"
                ? "Archived"
                : "Saved",
        );
      } finally {
        setBusy(false);
      }
    },
    [editing, pathname],
  );

  const remove = useCallback(async () => {
    if (!editing.id) return;
    if (!window.confirm("Delete this article? This cannot be undone.")) return;
    await fetch(`/api/admin/blog/${editing.id}`, { method: "DELETE" });
    router.push("/admin/blog/articles");
  }, [editing.id, router]);

  // Convert the markdown/JSON columns into blocks, then reopen in the block
  // editor. The markdown columns are kept intact server-side as a backup.
  const convertToBlocks = useCallback(async () => {
    if (!editing.id || converting) return;
    if (
      !window.confirm(
        "Convert this article to the block editor? Your markdown is kept as a backup, but editing moves to blocks.",
      )
    ) {
      return;
    }
    setConverting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/blog/${editing.id}/convert-to-blocks`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { blocks?: unknown; error?: string };
      if (!res.ok) {
        setError(data.error || "Convert failed");
        return;
      }
      const nextBlocks = JSON.stringify(data.blocks ?? []);
      setEditing((e) => ({ ...e, blocksJson: nextBlocks }));
      setNotice("Converted to blocks");
      router.refresh();
    } catch {
      setError("Convert failed; check your connection.");
    } finally {
      setConverting(false);
    }
  }, [editing.id, converting, router]);

  const scrollToY = (y: number) => window.scrollTo({ top: Math.max(0, y) });

  const jumpTop = useCallback(() => {
    const el = titleZoneRef.current;
    if (!el) return;
    scrollToY(el.getBoundingClientRect().top + window.scrollY - JUMP_OFFSET_PX);
  }, []);

  // Approximate scroll by line offset: textarea top + line * line-height.
  const jumpHeading = useCallback((h: OutlineHeading) => {
    const el = bodyRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(h.charIndex, h.charIndex);
    const lineHeight = parseFloat(window.getComputedStyle(el).lineHeight) || 21;
    scrollToY(el.getBoundingClientRect().top + window.scrollY + h.line * lineHeight - JUMP_OFFSET_PX);
  }, []);

  const scheduleIsFuture = editing.scheduledAt
    ? new Date(editing.scheduledAt).getTime() > Date.now()
    : false;

  // Block mode replaces the markdown editor body with the Blog OS block editor.
  // BlockEditor owns its own rail / canvas / inspector / save chrome and PUTs a
  // merge-safe { blocksJson } payload, so the article's status + metadata are
  // untouched. Requires a persisted id (its save targets /api/admin/blog/{id}).
  if (blockMode && editing.id) {
    return (
      <BlockEditor
        initialBlocks={blocks}
        articleId={editing.id}
        articleTitle={editing.title}
      />
    );
  }

  return (
    <div className="bos-ed">
      <EditorRail
        outline={outline}
        checks={checks}
        score={score}
        onJumpTop={jumpTop}
        onJumpHeading={jumpHeading}
      />

      <div className="bos-ed-center">
        <div className="bos-ed-strip">
          <Link href="/admin/blog/articles" className="bos-btn ghost sm">
            <EdIcon name="back" size={13} />
            Articles
          </Link>
          <StatusBadge status={editing.status} />
          <span className="bos-ed-savestate" role="status" aria-live="polite">
            {busy ? (
              "Saving..."
            ) : error ? (
              <span className="bos-ed-error">{error}</span>
            ) : notice ? (
              <>
                <EdIcon name="check" size={11} /> {notice}
              </>
            ) : null}
          </span>

          <div className="bos-right bos-row bos-wrap" style={{ gap: 8, justifyContent: "flex-end" }}>
            {editing.status === "published" && editing.slug && (
              <a
                href={`/blog/${editing.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bos-btn ghost sm"
              >
                <EdIcon name="external" size={12} />
                View live
              </a>
            )}
            {editing.id && (
              <button
                type="button"
                className="bos-btn ghost sm"
                disabled={busy || converting}
                onClick={() => void convertToBlocks()}
                title="Convert this article's markdown into the block editor (markdown kept as backup)"
              >
                <EdIcon name="layout" size={12} />
                {converting ? "Converting..." : "Convert to blocks"}
              </button>
            )}
            {editing.id && (
              <button type="button" className="bos-btn ghost sm danger" disabled={busy} onClick={() => void remove()}>
                Delete
              </button>
            )}
            {editing.id && editing.status !== "archived" && (
              <button type="button" className="bos-btn ghost sm" disabled={busy} onClick={() => void save("archived")}>
                Archive
              </button>
            )}
            {editing.status === "published" && (
              <button type="button" className="bos-btn ghost sm" disabled={busy} onClick={() => void save("draft")}>
                Unpublish
              </button>
            )}
            <button type="button" className="bos-btn sm" disabled={busy} onClick={() => void save()}>
              {editing.status === "published" ? "Save" : "Save draft"}
            </button>
            {editing.id && editing.status !== "published" && (
              <span className="bos-row" style={{ gap: 6 }}>
                <input
                  type="datetime-local"
                  className="bos-input bos-ed-dt"
                  value={isoToLocalInput(editing.scheduledAt)}
                  onChange={(e) => set("scheduledAt", localInputToIso(e.target.value))}
                  aria-label="Schedule date and time"
                />
                <button
                  type="button"
                  className="bos-btn sm"
                  disabled={busy || !publishable || !scheduleIsFuture}
                  onClick={() => void save("scheduled")}
                  title={
                    !publishable
                      ? "Hard QA rules failing, see Checks"
                      : !scheduleIsFuture
                        ? "Pick a future date and time"
                        : "Schedule"
                  }
                >
                  {editing.status === "scheduled" ? "Reschedule" : "Schedule"}
                </button>
              </span>
            )}
            <button
              type="button"
              className="bos-btn primary sm"
              disabled={busy || !publishable}
              onClick={() => void save("published")}
              title={publishable ? "Publish" : "Hard QA rules failing, see Checks"}
            >
              {editing.status === "published" ? "Update live" : editing.status === "scheduled" ? "Publish now" : "Publish"}
            </button>
          </div>
        </div>

        <div className="bos-ed-canvas">
          <div ref={titleZoneRef}>
            <div className="bos-row bos-wrap" style={{ gap: 8, marginBottom: 16 }}>
              <span className="bos-badge accent">
                {editing.cluster || "no cluster"} · {editing.funnelStage.toUpperCase()}
              </span>
              {editing.category ? <span className="bos-badge outline">{editing.category}</span> : null}
            </div>
            <AutoGrowArea
              className="bos-ed-title"
              value={editing.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Article title"
              aria-label="Title"
            />
            <AutoGrowArea
              className="bos-ed-dek"
              value={editing.excerpt}
              onChange={(e) => set("excerpt", e.target.value)}
              placeholder="Excerpt: the index card hook readers see on the blog index."
              aria-label="Excerpt"
            />
            <div className="bos-ed-meta">
              {editing.authorName || "No author set"} · {editing.readingTime} min read
            </div>
            {editing.heroImage.trim() ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="bos-ed-cover" src={editing.heroImage} alt="Hero image preview" />
            ) : null}
          </div>

          <div className="bos-col" style={{ gap: 20, marginTop: 30 }}>
            {CANVAS_SECTIONS.map((s) => (
              <div key={s.key} className="bos-ed-block">
                <div className="bos-ed-block-head">
                  <span className="bos-ed-tag">{s.tag}</span>
                  <span className="bos-ed-tag-hint">{s.hint}</span>
                </div>
                {s.key === "bodyMd" && (
                  <div className="bos-row bos-wrap" style={{ gap: 6, margin: "6px 0 10px" }} role="toolbar" aria-label="Insert content block">
                    {BODY_BLOCKS.map((b) => (
                      <button
                        key={b.label}
                        type="button"
                        className="bos-btn sm"
                        disabled={previewHtml !== null}
                        onClick={() => insertBlock(b.snippet)}
                      >
                        + {b.label}
                      </button>
                    ))}
                    {previewHtml !== null && (
                      <div className="bos-row" style={{ gap: 4, marginLeft: "auto" }} role="group" aria-label="Preview width">
                        {(["desktop", "tablet", "mobile"] as const).map((d) => (
                          <button
                            key={d}
                            type="button"
                            className={`bos-btn sm ${device === d ? "primary" : ""}`}
                            aria-pressed={device === d}
                            onClick={() => setDevice(d)}
                          >
                            {d[0].toUpperCase() + d.slice(1)}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      className={`bos-btn sm ${previewHtml !== null ? "primary" : ""}`}
                      style={previewHtml !== null ? undefined : { marginLeft: "auto" }}
                      aria-pressed={previewHtml !== null}
                      onClick={() => void togglePreview()}
                    >
                      {previewBusy ? "Rendering..." : previewHtml !== null ? "Back to editing" : "Preview"}
                    </button>
                  </div>
                )}
                {s.key === "bodyMd" && previewHtml !== null ? (
                  <div
                    className="blog-os"
                    style={{
                      background: "transparent",
                      maxWidth: device === "mobile" ? 390 : device === "tablet" ? 768 : "100%",
                      margin: device === "desktop" ? undefined : "0 auto",
                      border: device === "desktop" ? undefined : "1px solid var(--bos-border-soft)",
                      borderRadius: device === "desktop" ? undefined : 12,
                      padding: device === "desktop" ? undefined : "16px 18px",
                      transition: "max-width 0.2s ease",
                    }}
                  >
                    <div
                      className="article-body"
                      dangerouslySetInnerHTML={{ __html: previewHtml }}
                    />
                  </div>
                ) : null}
                {!(s.key === "bodyMd" && previewHtml !== null) && (
                  <AutoGrowArea
                    className="bos-ed-area"
                    value={editing[s.key]}
                    minHeight={s.minHeight}
                    onChange={(e) => set(s.key, e.target.value)}
                    areaRef={s.key === "bodyMd" ? bodyRef : undefined}
                    aria-label={s.tag}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <EditorInspector editing={editing} set={set} />
    </div>
  );
}

