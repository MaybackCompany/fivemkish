"use client";

// Blog OS BlockEditor — the design's 3-column block editor ported onto the real
// Block[] contract. Left rail (Outline / Blocks / SEO / Funnel), center canvas
// (device toggle + editable title + live block previews, drag-reorderable), a
// bottom quick-insert dock, and the right inspector (BlockInspector). Saves via
// PUT /api/admin/blog/{articleId} with a merge-safe { blocksJson } payload.
//
// Live previews reuse the real renderers through BlockRenderer (one block at a
// time), so the canvas matches the public article exactly. Block CSS + the
// --bos-* tokens are scoped under .blogos, which this component renders inside.

import "../../../(marketing)/blog/blog-os.css";
import "@/components/blog-blocks/blog-blocks.css";
import "./block-editor.css";

import { useCallback, useMemo, useRef, useState } from "react";
import type { Block, BlockSettings, BlockType } from "@/lib/blog-blocks/types";
import { BLOCK_LABELS } from "@/lib/blog-blocks/types";
import { BlockRenderer } from "@/components/blog-blocks/BlockRenderer";
import { Icon } from "@/components/blog-blocks/Icon";
import {
  BLOCK_LIBRARY,
  DOCK_ITEMS,
  defaultBlock,
  makeIdFactory,
} from "./block-editor-model";
import { Seg } from "./block-editor-ui";
import BlockInspector from "./BlockInspector";

type Device = "desktop" | "tablet" | "mobile";
type RailTab = "outline" | "blocks" | "seo" | "funnel";
type SaveState = "idle" | "saving" | "saved" | "error";

export interface BlockEditorProps {
  initialBlocks: Block[];
  articleId: string;
  articleTitle: string;
  onDirty?: () => void;
}

const TOAST_MS = 2400;

// Static SEO/Funnel checklists (this pass renders them as guidance only; wiring
// to the live QA engine is a later task — noted in the manifest).
const SEO_CHECKS: { state: "pass" | "warn"; text: string }[] = [
  { state: "pass", text: "Title contains main keyword" },
  { state: "pass", text: "Meta description set" },
  { state: "pass", text: "H2 structure valid" },
  { state: "warn", text: "Add 1-2 internal links" },
  { state: "pass", text: "FAQ schema will be emitted" },
];
const FUNNEL_CHECKS: { state: "pass" | "warn"; text: string }[] = [
  { state: "pass", text: "Strong intro hook" },
  { state: "pass", text: "Mid-article CTA present" },
  { state: "pass", text: "Social proof included" },
  { state: "warn", text: "Final CTA could be stronger" },
  { state: "pass", text: "Lead capture option" },
];

export default function BlockEditor({ initialBlocks, articleId, articleTitle, onDirty }: BlockEditorProps): React.JSX.Element {
  const nextId = useMemo(() => makeIdFactory(articleId), [articleId]);
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [title, setTitle] = useState<string>(articleTitle);
  const [selected, setSelected] = useState<number>(-1);
  const [railTab, setRailTab] = useState<RailTab>("outline");
  const [device, setDevice] = useState<Device>("desktop");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [toast, setToast] = useState<string | null>(null);

  const dragFrom = useRef<number | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string): void => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const markDirty = useCallback((): void => {
    setSaveState("idle");
    onDirty?.();
  }, [onDirty]);

  // ── mutations ───────────────────────────────────────────────
  const insert = useCallback(
    (type: BlockType): void => {
      const block: Block = { ...defaultBlock(type), id: nextId() } as Block;
      setBlocks((bs) => [...bs, block]);
      setSelected(blocks.length);
      markDirty();
      showToast(`${BLOCK_LABELS[type]} inserted`);
    },
    [blocks.length, markDirty, nextId, showToast],
  );

  const removeAt = useCallback(
    (i: number): void => {
      setBlocks((bs) => bs.filter((_, j) => j !== i));
      setSelected(-1);
      markDirty();
    },
    [markDirty],
  );

  const duplicateAt = useCallback(
    (i: number): void => {
      setBlocks((bs) => {
        const copy = { ...bs[i], id: nextId() } as Block;
        const out = [...bs];
        out.splice(i + 1, 0, copy);
        return out;
      });
      markDirty();
    },
    [markDirty, nextId],
  );

  const move = useCallback(
    (from: number, to: number): void => {
      setBlocks((bs) => {
        if (to < 0 || to >= bs.length || from === to) return bs;
        const out = [...bs];
        const [b] = out.splice(from, 1);
        out.splice(to, 0, b);
        return out;
      });
      setSelected((sel) => (sel === from ? to : sel));
      markDirty();
    },
    [markDirty],
  );

  const patchBlock = useCallback(
    (i: number, patch: Partial<Block>): void => {
      setBlocks((bs) => bs.map((b, j) => (j === i ? ({ ...b, ...patch } as Block) : b)));
      markDirty();
    },
    [markDirty],
  );

  const patchSettings = useCallback(
    (i: number, patch: Partial<BlockSettings>): void => {
      setBlocks((bs) =>
        bs.map((b, j) => (j === i ? ({ ...b, settings: { ...(b.settings ?? {}), ...patch } } as Block) : b)),
      );
      markDirty();
    },
    [markDirty],
  );

  // ── save ────────────────────────────────────────────────────
  const save = useCallback(async (): Promise<void> => {
    if (saveState === "saving") return;
    setSaveState("saving");
    try {
      const res = await fetch(`/api/admin/blog/${articleId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocksJson: JSON.stringify(blocks) }),
      });
      if (res.ok) {
        setSaveState("saved");
        showToast("Blocks saved");
      } else {
        setSaveState("error");
        showToast("Save failed");
      }
    } catch {
      setSaveState("error");
      showToast("Save failed");
    }
  }, [articleId, blocks, saveState, showToast]);

  // ── outline (h2/h3) ─────────────────────────────────────────
  const outline = useMemo(
    () =>
      blocks
        .map((b, i) => ({ b, i }))
        .filter(({ b }) => b.type === "h2" || b.type === "h3"),
    [blocks],
  );

  const score = Math.min(100, 40 + blocks.length * 6);
  const selectedBlock = selected >= 0 && selected < blocks.length ? blocks[selected] : null;

  return (
    <div className="ed">
      {/* LEFT RAIL */}
      <aside className="ed-rail" aria-label="Editor rail">
        <div className="ed-rail-tabs" role="tablist">
          {(["outline", "blocks", "seo", "funnel"] as RailTab[]).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={railTab === t} data-active={String(railTab === t)} onClick={() => setRailTab(t)}>
              {t === "outline" ? "Outline" : t === "blocks" ? "Blocks" : t === "seo" ? "SEO" : "Funnel"}
            </button>
          ))}
        </div>
        <div className="ed-rail-body bos-scroll">
          {railTab === "outline" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <button type="button" className="outline-item" data-active={String(selected === -1)} style={{ fontWeight: 600 }} onClick={() => setSelected(-1)}>
                <Icon name="layout" size={13} />
                Title &amp; article
              </button>
              {outline.length === 0 ? (
                <div className="insp-tip" style={{ marginTop: 8 }}>Add Heading 2 blocks to build the outline.</div>
              ) : (
                outline.map(({ b, i }) => (
                  <button
                    key={b.id}
                    type="button"
                    className="outline-item"
                    data-active={String(selected === i)}
                    data-sub={String(b.type === "h3")}
                    onClick={() => setSelected(i)}
                  >
                    <span className="ol-level">{b.type === "h2" ? "H2" : "H3"}</span>
                    <span className="ol-text">{b.type === "h2" || b.type === "h3" ? b.text : ""}</span>
                  </button>
                ))
              )}
              <div style={{ marginTop: 14 }}>
                <div className="insp-title" style={{ marginBottom: 8 }}>Content score</div>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <span className="ed-ring" style={{ "--ed-ring": score } as React.CSSProperties} aria-label={`Content score ${score} of 100`}>
                    <span>{score}</span>
                  </span>
                  <div style={{ fontSize: 11.5, color: "var(--bos-muted)", lineHeight: 1.5 }}>
                    {blocks.length} blocks
                    <br />
                    {outline.length} headings
                  </div>
                </div>
              </div>
            </div>
          )}

          {railTab === "blocks" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {BLOCK_LIBRARY.map((g) => (
                <div key={g.group} className="blocklib-group">
                  <div className="insp-title" style={{ marginBottom: 0 }}>{g.group}</div>
                  {g.items.map((it) => (
                    <button key={it.type} type="button" className="blocklib-item" onClick={() => insert(it.type)} title={`Insert ${it.name}`}>
                      <span className="ic"><Icon name={it.icon} size={14} /></span>
                      <span style={{ minWidth: 0 }}>
                        <span className="nm">{it.name}</span>
                        <span className="ds">{it.desc}</span>
                      </span>
                    </button>
                  ))}
                </div>
              ))}
              <div className="insp-tip">Click any block to insert it at the end, or use the dock below the canvas.</div>
            </div>
          )}

          {railTab === "seo" && (
            <div>
              <div className="insp-tip" style={{ marginBottom: 10 }}>Static guidance this pass — live QA wiring is a later task.</div>
              {SEO_CHECKS.map((c, i) => (
                <CheckRow key={i} state={c.state} text={c.text} />
              ))}
            </div>
          )}
          {railTab === "funnel" && (
            <div>
              <div className="insp-tip" style={{ marginBottom: 10 }}>Static guidance this pass — live QA wiring is a later task.</div>
              {FUNNEL_CHECKS.map((c, i) => (
                <CheckRow key={i} state={c.state} text={c.text} />
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* CENTER CANVAS */}
      <div className="ed-canvas-zone bos-scroll">
        <div className="ed-topbar">
          <span className="ed-status">
            <Icon name="check" size={12} style={{ color: saveState === "error" ? "var(--bos-bad)" : "var(--bos-ok)" }} />
            {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved just now" : saveState === "error" ? "Save failed" : "Unsaved changes"}
          </span>
          <div className="ed-device">
            <Seg<Device>
              options={[
                { value: "desktop", label: "Desktop" },
                { value: "tablet", label: "Tablet" },
                { value: "mobile", label: "Mobile" },
              ]}
              value={device}
              onChange={setDevice}
              ariaLabel="Preview device"
            />
          </div>
          <button type="button" className="ed-save-btn" onClick={save} disabled={saveState === "saving"}>
            <Icon name="send" size={13} />
            {saveState === "saving" ? "Saving…" : "Save"}
          </button>
        </div>

        <div className="ed-canvas" data-device={device} onClick={() => setSelected(-1)}>
          <div onClick={(e) => { e.stopPropagation(); setSelected(-1); }}>
            <textarea
              className="ed-title"
              rows={1}
              value={title}
              aria-label="Article title"
              onChange={(e) => {
                setTitle(e.target.value);
                markDirty();
              }}
            />
          </div>

          <div className="article-body" style={{ marginTop: 36 }}>
            {blocks.length === 0 ? (
              <div className="ed-empty">
                <Icon name="sparkle" size={22} />
                <div>No blocks yet. Insert one from the Blocks tab or the dock below.</div>
              </div>
            ) : (
              blocks.map((b, i) => (
                <div
                  key={b.id}
                  className="ed-block"
                  data-selected={String(selected === i)}
                  draggable
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelected(i);
                  }}
                  onDragStart={(e) => {
                    dragFrom.current = i;
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    const r = e.currentTarget.getBoundingClientRect();
                    const top = e.clientY < r.top + r.height / 2;
                    e.currentTarget.classList.toggle("dragover-top", top);
                    e.currentTarget.classList.toggle("dragover-bot", !top);
                  }}
                  onDragLeave={(e) => e.currentTarget.classList.remove("dragover-top", "dragover-bot")}
                  onDrop={(e) => {
                    e.preventDefault();
                    const r = e.currentTarget.getBoundingClientRect();
                    const after = e.clientY >= r.top + r.height / 2;
                    e.currentTarget.classList.remove("dragover-top", "dragover-bot");
                    const from = dragFrom.current;
                    dragFrom.current = null;
                    if (from === null) return;
                    let to = after ? i + 1 : i;
                    if (from < to) to -= 1;
                    move(from, to);
                  }}
                >
                  <span className="blk-tag">{BLOCK_LABELS[b.type]}</span>
                  <div className="blk-tools" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="blk-tool" title="Move up" aria-label="Move block up" onClick={() => move(i, i - 1)}>
                      <Icon name="arrowUp" size={12} />
                    </button>
                    <button type="button" className="blk-tool" title="Move down" aria-label="Move block down" onClick={() => move(i, i + 1)} style={{ transform: "rotate(180deg)" }}>
                      <Icon name="arrowUp" size={12} />
                    </button>
                    <button type="button" className="blk-tool" title="Duplicate" aria-label="Duplicate block" onClick={() => duplicateAt(i)}>
                      <Icon name="copy" size={12} />
                    </button>
                    <button type="button" className="blk-tool danger" title="Delete" aria-label="Delete block" onClick={() => removeAt(i)}>
                      <Icon name="trash" size={12} />
                    </button>
                  </div>
                  <BlockRenderer blocks={[b]} articleTitle={title} />
                </div>
              ))
            )}
          </div>
        </div>

        {/* BOTTOM DOCK */}
        <div className="ed-dock-wrap">
          <div className="dock">
            {DOCK_ITEMS.map((d) => (
              <button key={d.tip} type="button" onClick={() => insert(d.type)} aria-label={`Insert ${d.tip}`}>
                <span className="dock-tip">{d.tip}</span>
                <Icon name={d.icon} size={17} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT INSPECTOR */}
      {selectedBlock ? (
        <BlockInspector
          block={selectedBlock}
          onPatch={(patch) => patchBlock(selected, patch)}
          onSettings={(patch) => patchSettings(selected, patch)}
        />
      ) : (
        <aside className="ed-inspector bos-scroll" aria-label="Article settings">
          <div className="insp-section">
            <div className="insp-title">Article</div>
            <div className="ed-empty">
              <Icon name="sparkle" size={22} />
              <div>Select a block on the canvas to edit its content and settings.</div>
            </div>
          </div>
        </aside>
      )}

      {toast ? (
        <div className="ed-toast" role="status">
          <Icon name="check" size={14} />
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function CheckRow({ state, text }: { state: "pass" | "warn"; text: string }): React.JSX.Element {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 9, padding: "7px 0", fontSize: 12.5 }}>
      <span
        style={{
          width: 18,
          height: 18,
          borderRadius: 99,
          background: state === "pass" ? "var(--bos-ok-soft)" : "var(--bos-warn-soft)",
          color: state === "pass" ? "var(--bos-ok)" : "var(--bos-warn)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flex: "none",
          marginTop: 1,
        }}
      >
        <Icon name={state === "pass" ? "check" : "alert"} size={10} stroke={2.4} />
      </span>
      <span style={{ color: "var(--bos-ink-2)" }}>{text}</span>
    </div>
  );
}

