"use client";

// Right inspector (296px). Given the selected Block, renders editable fields for
// that block's own props plus the shared settings envelope (spacing / background
// / animation / device visibility). Every edit calls onPatch with a shallow
// partial of the block; settings edits call onSettings. When no block is
// selected the parent renders the article-level note instead of this component.

import type {
  BentoTile,
  Block,
  BlockSettings,
  BlockType,
  CalloutTone,
  LeadFormType,
  PricingTier,
} from "@/lib/blog-blocks/types";
import { BLOCK_LABELS } from "@/lib/blog-blocks/types";
import { Icon } from "@/components/blog-blocks/Icon";
import { Seg, Toggle, InspRow, Field } from "./block-editor-ui";
import {
  SPACING_OPTS,
  SPACING_LABELS,
  BG_OPTS,
  BG_LABELS,
  ANIM_OPTS,
  ANIM_LABELS,
  LEAD_FORM_LABELS,
} from "./block-editor-model";

type Patch = (patch: Partial<Block>) => void;

export interface BlockInspectorProps {
  block: Block;
  onPatch: Patch;
  onSettings: (patch: Partial<BlockSettings>) => void;
}

// Convenience: clone an array with one element replaced/removed/appended.
function replaceAt<T>(arr: T[], i: number, value: T): T[] {
  return arr.map((v, j) => (j === i ? value : v));
}
function removeAt<T>(arr: T[], i: number): T[] {
  return arr.filter((_, j) => j !== i);
}

export default function BlockInspector({ block, onPatch, onSettings }: BlockInspectorProps): React.JSX.Element {
  return (
    <aside className="ed-inspector bos-scroll" aria-label="Block settings">
      <div className="insp-section">
        <div className="insp-title">{BLOCK_LABELS[block.type as BlockType]} · settings</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <BlockFields block={block} onPatch={onPatch} />
        </div>
      </div>
      <SettingsEnvelope block={block} onSettings={onSettings} />
    </aside>
  );
}

// ── per-type field editors ────────────────────────────────────

function BlockFields({ block, onPatch }: { block: Block; onPatch: Patch }): React.JSX.Element {
  switch (block.type) {
    case "p":
      return (
        <Field label="Rich text (HTML)">
          <textarea
            className="insp-area"
            value={block.html}
            onChange={(e) => onPatch({ html: e.target.value })}
            aria-label="Paragraph HTML"
          />
        </Field>
      );
    case "h2":
    case "h3":
      return (
        <Field label="Heading text">
          <input className="insp-input" value={block.text} onChange={(e) => onPatch({ text: e.target.value })} aria-label="Heading text" />
        </Field>
      );
    case "hero":
      return (
        <>
          <Field label="Kicker">
            <input className="insp-input" value={block.kicker ?? ""} onChange={(e) => onPatch({ kicker: e.target.value })} aria-label="Kicker" />
          </Field>
          <Field label="Title">
            <input className="insp-input" value={block.title} onChange={(e) => onPatch({ title: e.target.value })} aria-label="Hero title" />
          </Field>
          <Field label="Dek">
            <textarea className="insp-area" value={block.dek ?? ""} onChange={(e) => onPatch({ dek: e.target.value })} aria-label="Hero dek" />
          </Field>
          <Field label="Cover image URL">
            <input className="insp-input mono" value={block.coverImage ?? ""} onChange={(e) => onPatch({ coverImage: e.target.value })} aria-label="Cover image URL" />
          </Field>
          <Field label="Cover alt text">
            <input className="insp-input" value={block.coverAlt ?? ""} onChange={(e) => onPatch({ coverAlt: e.target.value })} aria-label="Cover alt text" />
          </Field>
        </>
      );
    case "toc":
      return (
        <Field label="Title">
          <input className="insp-input" value={block.title ?? ""} onChange={(e) => onPatch({ title: e.target.value })} aria-label="TOC title" />
        </Field>
      );
    case "image":
      return (
        <>
          <Field label="Image URL">
            <input className="insp-input mono" value={block.src} onChange={(e) => onPatch({ src: e.target.value })} aria-label="Image URL" />
          </Field>
          <Field label="Alt text" hint="required">
            <input className="insp-input" value={block.alt} onChange={(e) => onPatch({ alt: e.target.value })} aria-label="Image alt text" />
          </Field>
          <Field label="Caption">
            <input className="insp-input" value={block.caption ?? ""} onChange={(e) => onPatch({ caption: e.target.value })} aria-label="Image caption" />
          </Field>
        </>
      );
    case "video":
      return (
        <>
          <Field label="Provider">
            <Seg<"youtube" | "file">
              options={[{ value: "youtube", label: "YouTube" }, { value: "file", label: "File" }]}
              value={block.provider}
              onChange={(provider) => onPatch({ provider })}
              ariaLabel="Video provider"
            />
          </Field>
          <Field label="URL or ID">
            <input className="insp-input mono" value={block.url} onChange={(e) => onPatch({ url: e.target.value })} aria-label="Video URL" />
          </Field>
          <Field label="Caption">
            <input className="insp-input" value={block.caption ?? ""} onChange={(e) => onPatch({ caption: e.target.value })} aria-label="Video caption" />
          </Field>
        </>
      );
    case "code":
      return (
        <>
          <Field label="Language">
            <input className="insp-input mono" value={block.lang ?? ""} onChange={(e) => onPatch({ lang: e.target.value })} aria-label="Code language" />
          </Field>
          <Field label="Code">
            <textarea className="insp-area" style={{ fontFamily: "var(--bos-mono)", minHeight: 120 }} value={block.code} onChange={(e) => onPatch({ code: e.target.value })} aria-label="Code" />
          </Field>
        </>
      );
    case "quote":
      return (
        <>
          <Field label="Quote">
            <textarea className="insp-area" value={block.text} onChange={(e) => onPatch({ text: e.target.value })} aria-label="Quote text" />
          </Field>
          <Field label="Attribution">
            <input className="insp-input" value={block.who ?? ""} onChange={(e) => onPatch({ who: e.target.value })} aria-label="Quote attribution" />
          </Field>
        </>
      );
    case "stat":
      return (
        <>
          <Field label="Value">
            <input
              className="insp-input"
              type="number"
              value={Number.isFinite(block.value) ? block.value : 0}
              onChange={(e) => onPatch({ value: Number(e.target.value) || 0 })}
              aria-label="Stat value"
            />
          </Field>
          <Field label="Prefix">
            <input className="insp-input" value={block.prefix ?? ""} onChange={(e) => onPatch({ prefix: e.target.value })} aria-label="Stat prefix" />
          </Field>
          <Field label="Suffix">
            <input className="insp-input" value={block.suffix ?? ""} onChange={(e) => onPatch({ suffix: e.target.value })} aria-label="Stat suffix" />
          </Field>
          <Field label="Label">
            <textarea className="insp-area" value={block.label} onChange={(e) => onPatch({ label: e.target.value })} aria-label="Stat label" />
          </Field>
          <InspRow label="Animate ticker">
            <Toggle on={block.animate ?? true} onChange={(animate) => onPatch({ animate })} label="Animate ticker" />
          </InspRow>
        </>
      );
    case "callout":
      return (
        <>
          <Field label="Tone">
            <Seg<CalloutTone>
              options={[{ value: "info", label: "Info" }, { value: "warn", label: "Warning" }, { value: "ok", label: "Success" }]}
              value={block.tone}
              onChange={(tone) => onPatch({ tone })}
              ariaLabel="Callout tone"
            />
          </Field>
          <Field label="Title">
            <input className="insp-input" value={block.title ?? ""} onChange={(e) => onPatch({ title: e.target.value })} aria-label="Callout title" />
          </Field>
          <Field label="Body">
            <textarea className="insp-area" value={block.text} onChange={(e) => onPatch({ text: e.target.value })} aria-label="Callout body" />
          </Field>
        </>
      );
    case "faq": {
      const items = block.items;
      return (
        <ItemList
          title={`${items.length} questions`}
          tip="FAQPage schema is generated automatically from these questions."
          onAdd={() => onPatch({ items: [...items, { q: "New question?", a: "Answer it clearly." }] })}
        >
          {items.map((it, i) => (
            <div className="insp-list-item" key={i}>
              <div className="insp-list-head">
                <span>Q{i + 1}</span>
                <button type="button" className="blk-tool danger" aria-label={`Remove question ${i + 1}`} onClick={() => onPatch({ items: removeAt(items, i) })}>
                  <Icon name="trash" size={12} />
                </button>
              </div>
              <input className="insp-input" value={it.q} placeholder="Question" aria-label={`Question ${i + 1}`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, q: e.target.value }) })} />
              <textarea className="insp-area" value={it.a} placeholder="Answer" aria-label={`Answer ${i + 1}`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, a: e.target.value }) })} />
            </div>
          ))}
        </ItemList>
      );
    }
    case "steps": {
      const items = block.items;
      return (
        <ItemList
          title={`${items.length} steps`}
          tip="Steps render with connector lines and numbered badges."
          onAdd={() => onPatch({ items: [...items, { t: "Step", d: "What the reader does." }] })}
        >
          {items.map((it, i) => (
            <div className="insp-list-item" key={i}>
              <div className="insp-list-head">
                <span>Step {i + 1}</span>
                <button type="button" className="blk-tool danger" aria-label={`Remove step ${i + 1}`} onClick={() => onPatch({ items: removeAt(items, i) })}>
                  <Icon name="trash" size={12} />
                </button>
              </div>
              <input className="insp-input" value={it.t} placeholder="Title" aria-label={`Step ${i + 1} title`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, t: e.target.value }) })} />
              <textarea className="insp-area" value={it.d} placeholder="Detail" aria-label={`Step ${i + 1} detail`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, d: e.target.value }) })} />
            </div>
          ))}
        </ItemList>
      );
    }
    case "leadmagnet":
      return (
        <>
          <Field label="Title">
            <input className="insp-input" value={block.title} onChange={(e) => onPatch({ title: e.target.value })} aria-label="Lead magnet title" />
          </Field>
          <Field label="Blurb">
            <textarea className="insp-area" value={block.blurb ?? ""} onChange={(e) => onPatch({ blurb: e.target.value })} aria-label="Lead magnet blurb" />
          </Field>
          <Field label="Magnet label" hint="captured on the lead">
            <input className="insp-input" value={block.magnet ?? ""} onChange={(e) => onPatch({ magnet: e.target.value })} aria-label="Magnet label" />
          </Field>
          <Field label="Form type">
            <select className="insp-select" value={block.formType ?? "dl"} onChange={(e) => onPatch({ formType: e.target.value as LeadFormType })} aria-label="Form type">
              {LEAD_FORM_LABELS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Button label">
            <input className="insp-input" value={block.buttonLabel ?? ""} onChange={(e) => onPatch({ buttonLabel: e.target.value })} aria-label="Button label" />
          </Field>
          <InspRow label="Phone field">
            <Toggle on={block.phone ?? false} onChange={(phone) => onPatch({ phone })} label="Phone field" />
          </InspRow>
          <InspRow label="Consent checkbox">
            <Toggle on={block.consent ?? true} onChange={(consent) => onPatch({ consent })} label="Consent checkbox" />
          </InspRow>
          <InspRow label="Hidden UTM fields">
            <Toggle on={block.utm ?? true} onChange={(utm) => onPatch({ utm })} label="Hidden UTM fields" />
          </InspRow>
          <Field label="CRM webhook">
            <input className="insp-input mono" value={block.webhook ?? ""} placeholder="https://hooks.crm.com/…" onChange={(e) => onPatch({ webhook: e.target.value })} aria-label="CRM webhook" />
          </Field>
        </>
      );
    case "newsletter":
      return (
        <>
          <Field label="Title">
            <input className="insp-input" value={block.title ?? ""} onChange={(e) => onPatch({ title: e.target.value })} aria-label="Newsletter title" />
          </Field>
          <Field label="Blurb">
            <textarea className="insp-area" value={block.blurb ?? ""} onChange={(e) => onPatch({ blurb: e.target.value })} aria-label="Newsletter blurb" />
          </Field>
        </>
      );
    case "pricing":
      return <PricingFields tiers={block.tiers} beam={block.beam ?? true} highlightMiddle={block.highlightMiddle ?? true} badge={block.badge} heading={block.heading} subtitle={block.subtitle} ctaHref={block.ctaHref} onPatch={onPatch} />;
    case "banner":
      return (
        <>
          <Field label="Text">
            <input className="insp-input" value={block.text} onChange={(e) => onPatch({ text: e.target.value })} aria-label="Banner text" />
          </Field>
          <Field label="Button label">
            <input className="insp-input" value={block.label ?? ""} onChange={(e) => onPatch({ label: e.target.value })} aria-label="Banner button label" />
          </Field>
          <Field label="Link">
            <input className="insp-input mono" value={block.href ?? ""} onChange={(e) => onPatch({ href: e.target.value })} aria-label="Banner link" />
          </Field>
        </>
      );
    case "stickycta":
      return (
        <>
          <Field label="Hook">
            <input className="insp-input" value={block.hook} onChange={(e) => onPatch({ hook: e.target.value })} aria-label="Sticky CTA hook" />
          </Field>
          <Field label="Button label">
            <input className="insp-input" value={block.label} onChange={(e) => onPatch({ label: e.target.value })} aria-label="Sticky CTA label" />
          </Field>
          <Field label="Link">
            <input className="insp-input mono" value={block.href} onChange={(e) => onPatch({ href: e.target.value })} aria-label="Sticky CTA link" />
          </Field>
        </>
      );
    case "casestudy":
      return (
        <>
          <Field label="Result">
            <input className="insp-input" value={block.result} onChange={(e) => onPatch({ result: e.target.value })} aria-label="Case study result" />
          </Field>
          <Field label="Metric">
            <input className="insp-input" value={block.metric ?? ""} onChange={(e) => onPatch({ metric: e.target.value })} aria-label="Case study metric" />
          </Field>
          <Field label="Quote">
            <textarea className="insp-area" value={block.quote ?? ""} onChange={(e) => onPatch({ quote: e.target.value })} aria-label="Case study quote" />
          </Field>
          <Field label="Link">
            <input className="insp-input mono" value={block.href ?? ""} onChange={(e) => onPatch({ href: e.target.value })} aria-label="Case study link" />
          </Field>
        </>
      );
    case "authorbio":
      return (
        <>
          <Field label="Name">
            <input className="insp-input" value={block.name} onChange={(e) => onPatch({ name: e.target.value })} aria-label="Author name" />
          </Field>
          <Field label="Role">
            <input className="insp-input" value={block.role ?? ""} onChange={(e) => onPatch({ role: e.target.value })} aria-label="Author role" />
          </Field>
          <Field label="Bio">
            <textarea className="insp-area" value={block.bio ?? ""} onChange={(e) => onPatch({ bio: e.target.value })} aria-label="Author bio" />
          </Field>
        </>
      );
    case "share":
      return (
        <Field label="Label">
          <input className="insp-input" value={block.label ?? ""} onChange={(e) => onPatch({ label: e.target.value })} aria-label="Share label" />
        </Field>
      );
    case "gallery": {
      const images = block.images;
      return (
        <>
          <Field label="Layout">
            <Seg<"grid" | "carousel">
              options={[{ value: "grid", label: "Grid" }, { value: "carousel", label: "Carousel" }]}
              value={block.layout ?? "grid"}
              onChange={(layout) => onPatch({ layout })}
              ariaLabel="Gallery layout"
            />
          </Field>
          <ItemList
            title={`${images.length} images`}
            tip="Every image needs alt text before publishing."
            onAdd={() => onPatch({ images: [...images, { src: "", alt: "" }] })}
          >
            {images.map((im, i) => (
              <div className="insp-list-item" key={i}>
                <div className="insp-list-head">
                  <span>Image {i + 1}</span>
                  <button type="button" className="blk-tool danger" aria-label={`Remove image ${i + 1}`} onClick={() => onPatch({ images: removeAt(images, i) })}>
                    <Icon name="trash" size={12} />
                  </button>
                </div>
                <input className="insp-input mono" value={im.src} placeholder="Image URL" aria-label={`Image ${i + 1} URL`} onChange={(e) => onPatch({ images: replaceAt(images, i, { ...im, src: e.target.value }) })} />
                <input className="insp-input" value={im.alt} placeholder="Alt text" aria-label={`Image ${i + 1} alt text`} onChange={(e) => onPatch({ images: replaceAt(images, i, { ...im, alt: e.target.value }) })} />
                <input className="insp-input" value={im.caption ?? ""} placeholder="Caption" aria-label={`Image ${i + 1} caption`} onChange={(e) => onPatch({ images: replaceAt(images, i, { ...im, caption: e.target.value }) })} />
              </div>
            ))}
          </ItemList>
        </>
      );
    }
    case "timeline": {
      const items = block.items;
      return (
        <ItemList
          title={`${items.length} events`}
          tip="Events render on a vertical timeline in order."
          onAdd={() => onPatch({ items: [...items, { date: "", title: "Event", detail: "" }] })}
        >
          {items.map((it, i) => (
            <div className="insp-list-item" key={i}>
              <div className="insp-list-head">
                <span>Event {i + 1}</span>
                <button type="button" className="blk-tool danger" aria-label={`Remove event ${i + 1}`} onClick={() => onPatch({ items: removeAt(items, i) })}>
                  <Icon name="trash" size={12} />
                </button>
              </div>
              <input className="insp-in…35 tokens truncated…te: e.target.value }) })} />
              <input className="insp-input" value={it.title} placeholder="Title" aria-label={`Event ${i + 1} title`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, title: e.target.value }) })} />
              <textarea className="insp-area" value={it.detail ?? ""} placeholder="Detail" aria-label={`Event ${i + 1} detail`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, detail: e.target.value }) })} />
            </div>
          ))}
        </ItemList>
      );
    }
    case "beforeafter":
      return (
        <>
          <Field label="Before label">
            <input className="insp-input" value={block.before.label} onChange={(e) => onPatch({ before: { ...block.before, label: e.target.value } })} aria-label="Before label" />
          </Field>
          <Field label="Before items" hint="one per line">
            <textarea className="insp-area" value={block.before.items.join("\n")} aria-label="Before items" onChange={(e) => onPatch({ before: { ...block.before, items: e.target.value.split("\n").filter((x) => x.length > 0) } })} />
          </Field>
          <Field label="After label">
            <input className="insp-input" value={block.after.label} onChange={(e) => onPatch({ after: { ...block.after, label: e.target.value } })} aria-label="After label" />
          </Field>
          <Field label="After items" hint="one per line">
            <textarea className="insp-area" value={block.after.items.join("\n")} aria-label="After items" onChange={(e) => onPatch({ after: { ...block.after, items: e.target.value.split("\n").filter((x) => x.length > 0) } })} />
          </Field>
        </>
      );
    case "productcards": {
      const items = block.items;
      return (
        <ItemList
          title={`${items.length} products`}
          tip="Cards link to a product or page; price and badge are optional."
          onAdd={() => onPatch({ items: [...items, { title: "Product" }] })}
        >
          {items.map((it, i) => (
            <div className="insp-list-item" key={i}>
              <div className="insp-list-head">
                <span>Product {i + 1}</span>
                <button type="button" className="blk-tool danger" aria-label={`Remove product ${i + 1}`} onClick={() => onPatch({ items: removeAt(items, i) })}>
                  <Icon name="trash" size={12} />
                </button>
              </div>
              <input className="insp-input" value={it.title} placeholder="Title" aria-label={`Product ${i + 1} title`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, title: e.target.value }) })} />
              <div style={{ display: "flex", gap: 6 }}>
                <input className="insp-input" value={it.price ?? ""} placeholder="Price" aria-label={`Product ${i + 1} price`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, price: e.target.value }) })} />
                <input className="insp-input" value={it.badge ?? ""} placeholder="Badge" aria-label={`Product ${i + 1} badge`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, badge: e.target.value }) })} />
              </div>
              <textarea className="insp-area" value={it.desc ?? ""} placeholder="Description" aria-label={`Product ${i + 1} description`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, desc: e.target.value }) })} />
              <input className="insp-input mono" value={it.href ?? ""} placeholder="Link" aria-label={`Product ${i + 1} link`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, href: e.target.value }) })} />
            </div>
          ))}
        </ItemList>
      );
    }
    case "comparison": {
      const columns = block.columns;
      const rows = block.rows;
      const cellToText = (c: string | boolean): string => (typeof c === "boolean" ? (c ? "true" : "false") : c);
      const textToCell = (s: string): string | boolean => (s === "true" ? true : s === "false" ? false : s);
      return (
        <>
          <Field label="Columns" hint="one per line; first = row-label column">
            <textarea className="insp-area" value={columns.join("\n")} aria-label="Comparison columns" onChange={(e) => onPatch({ columns: e.target.value.split("\n").filter((x) => x.length > 0) })} />
          </Field>
          <ItemList
            title={`${rows.length} rows`}
            tip={'Cells: one per line. Use "true" / "false" for check / cross.'}
            onAdd={() => onPatch({ rows: [...rows, { label: "Row", cells: [] }] })}
          >
            {rows.map((r, i) => (
              <div className="insp-list-item" key={i}>
                <div className="insp-list-head">
                  <span>Row {i + 1}</span>
                  <button type="button" className="blk-tool danger" aria-label={`Remove row ${i + 1}`} onClick={() => onPatch({ rows: removeAt(rows, i) })}>
                    <Icon name="trash" size={12} />
                  </button>
                </div>
                <input className="insp-input" value={r.label} placeholder="Row label" aria-label={`Row ${i + 1} label`} onChange={(e) => onPatch({ rows: replaceAt(rows, i, { ...r, label: e.target.value }) })} />
                <textarea className="insp-area" value={r.cells.map(cellToText).join("\n")} placeholder="One cell per line" aria-label={`Row ${i + 1} cells`} onChange={(e) => onPatch({ rows: replaceAt(rows, i, { ...r, cells: e.target.value.split("\n").filter((x) => x.length > 0).map(textToCell) }) })} />
              </div>
            ))}
          </ItemList>
        </>
      );
    }
    case "proscons":
      return (
        <>
          <Field label="Pros title">
            <input className="insp-input" value={block.prosTitle ?? ""} onChange={(e) => onPatch({ prosTitle: e.target.value })} aria-label="Pros title" />
          </Field>
          <Field label="Pros" hint="one per line">
            <textarea className="insp-area" value={block.pros.join("\n")} aria-label="Pros" onChange={(e) => onPatch({ pros: e.target.value.split("\n").filter((x) => x.length > 0) })} />
          </Field>
          <Field label="Cons title">
            <input className="insp-input" value={block.consTitle ?? ""} onChange={(e) => onPatch({ consTitle: e.target.value })} aria-label="Cons title" />
          </Field>
          <Field label="Cons" hint="one per line">
            <textarea className="insp-area" value={block.cons.join("\n")} aria-label="Cons" onChange={(e) => onPatch({ cons: e.target.value.split("\n").filter((x) => x.length > 0) })} />
          </Field>
        </>
      );
    case "exitintent":
      return (
        <>
          <Field label="Title">
            <input className="insp-input" value={block.title} onChange={(e) => onPatch({ title: e.target.value })} aria-label="Exit-intent title" />
          </Field>
          <Field label="Offer">
            <textarea className="insp-area" value={block.offer ?? ""} onChange={(e) => onPatch({ offer: e.target.value })} aria-label="Exit-intent offer" />
          </Field>
          <Field label="Button label">
            <input className="insp-input" value={block.label} onChange={(e) => onPatch({ label: e.target.value })} aria-label="Exit-intent button label" />
          </Field>
          <Field label="Link">
            <input className="insp-input mono" value={block.href} onChange={(e) => onPatch({ href: e.target.value })} aria-label="Exit-intent link" />
          </Field>
        </>
      );
    case "bento": {
      const tiles = block.tiles;
      const ACCENTS: NonNullable<BentoTile["accent"]>[] = ["indigo", "emerald", "amber", "blue"];
      const SPANS: NonNullable<BentoTile["span"]>[] = ["normal", "wide", "tall"];
      return (
        <ItemList
          title={`${tiles.length} tiles`}
          tip="Tiles fill the grid; wide/tall tiles span two cells."
          onAdd={() => onPatch({ tiles: [...tiles, { title: "Tile" }] })}
        >
          {tiles.map((t, i) => (
            <div className="insp-list-item" key={i}>
              <div className="insp-list-head">
                <span>Tile {i + 1}</span>
                <button type="button" className="blk-tool danger" aria-label={`Remove tile ${i + 1}`} onClick={() => onPatch({ tiles: removeAt(tiles, i) })}>
                  <Icon name="trash" size={12} />
                </button>
              </div>
              <input className="insp-input" value={t.title} placeholder="Title" aria-label={`Tile ${i + 1} title`} onChange={(e) => onPatch({ tiles: replaceAt(tiles, i, { ...t, title: e.target.value }) })} />
              <textarea className="insp-area" value={t.body ?? ""} placeholder="Body" aria-label={`Tile ${i + 1} body`} onChange={(e) => onPatch({ tiles: replaceAt(tiles, i, { ...t, body: e.target.value }) })} />
              <div style={{ display: "flex", gap: 6 }}>
                <select className="insp-select" value={t.accent ?? "indigo"} aria-label={`Tile ${i + 1} accent`} onChange={(e) => onPatch({ tiles: replaceAt(tiles, i, { ...t, accent: e.target.value as BentoTile["accent"] }) })}>
                  {ACCENTS.map((a) => (<option key={a} value={a}>{a}</option>))}
                </select>
                <select className="insp-select" value={t.span ?? "normal"} aria-label={`Tile ${i + 1} span`} onChange={(e) => onPatch({ tiles: replaceAt(tiles, i, { ...t, span: e.target.value as BentoTile["span"] }) })}>
                  {SPANS.map((sp) => (<option key={sp} value={sp}>{sp}</option>))}
                </select>
              </div>
            </div>
          ))}
        </ItemList>
      );
    }
    case "testimonials": {
      const items = block.items;
      return (
        <ItemList
          title={`${items.length} testimonials`}
          tip="Testimonials scroll in a marquee row."
          onAdd={() => onPatch({ items: [...items, { name: "Name", quote: "Quote" }] })}
        >
          {items.map((it, i) => (
            <div className="insp-list-item" key={i}>
              <div className="insp-list-head">
                <span>Quote {i + 1}</span>
                <button type="button" className="blk-tool danger" aria-label={`Remove testimonial ${i + 1}`} onClick={() => onPatch({ items: removeAt(items, i) })}>
                  <Icon name="trash" size={12} />
                </button>
              </div>
              <input className="insp-input" value={it.name} placeholder="Name" aria-label={`Testimonial ${i + 1} name`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, name: e.target.value }) })} />
              <input className="insp-input" value={it.who ?? ""} placeholder="Role / company" aria-label={`Testimonial ${i + 1} role`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, who: e.target.value }) })} />
              <textarea className="insp-area" value={it.quote} placeholder="Quote" aria-label={`Testimonial ${i + 1} quote`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, quote: e.target.value }) })} />
            </div>
          ))}
        </ItemList>
      );
    }
    case "logos": {
      const items = block.items;
      return (
        <ItemList
          title={`${items.length} logos`}
          tip="Name shows as a wordmark when no image URL is set."
          onAdd={() => onPatch({ items: [...items, { name: "Brand" }] })}
        >
          {items.map((it, i) => (
            <div className="insp-list-item" key={i}>
              <div className="insp-list-head">
                <span>Logo {i + 1}</span>
                <button type="button" className="blk-tool danger" aria-label={`Remove logo ${i + 1}`} onClick={() => onPatch({ items: removeAt(items, i) })}>
                  <Icon name="trash" size={12} />
                </button>
              </div>
              <input className="insp-input" value={it.name} placeholder="Brand name" aria-label={`Logo ${i + 1} name`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, name: e.target.value }) })} />
              <input className="insp-input mono" value={it.src ?? ""} placeholder="Logo URL (optional)" aria-label={`Logo ${i + 1} URL`} onChange={(e) => onPatch({ items: replaceAt(items, i, { ...it, src: e.target.value }) })} />
            </div>
          ))}
        </ItemList>
      );
    }
    case "related":
      return (
        <Field label="Article slugs" hint="one per line; empty = auto same-category">
          <textarea className="insp-area mono" value={(block.slugs ?? []).join("\n")} aria-label="Related article slugs" onChange={(e) => onPatch({ slugs: e.target.value.split("\n").map((x) => x.trim()).filter((x) => x.length > 0) })} />
        </Field>
      );
    default:
      // Exhaustive: every BlockType above has an editor. This guards future
      // additions to the union — surface a note instead of an empty inspector.
      return <div className="insp-tip">This block has no inline fields yet. Use Spacing &amp; style below.</div>;
  }
}

// ── pricing tiers sub-editor ──────────────────────────────────

function PricingFields({
  tiers,
  beam,
  highlightMiddle,
  badge,
  heading,
  subtitle,
  ctaHref,
  onPatch,
}: {
  tiers: PricingTier[];
  beam: boolean;
  highlightMiddle: boolean;
  badge?: string;
  heading?: string;
  subtitle?: string;
  ctaHref?: string;
  onPatch: Patch;
}): React.JSX.Element {
  const setTier = (i: number, next: PricingTier): void => onPatch({ tiers: replaceAt(tiers, i, next) });
  return (
    <>
      <Field label="Badge">
        <input className="insp-input" value={badge ?? ""} onChange={(e) => onPatch({ badge: e.target.value })} aria-label="Pricing badge" />
      </Field>
      <Field label="Heading">
        <input className="insp-input" value={heading ?? ""} onChange={(e) => onPatch({ heading: e.target.value })} aria-label="Pricing heading" />
      </Field>
      <Field label="Subtitle">
        <input className="insp-input" value={subtitle ?? ""} onChange={(e) => onPatch({ subtitle: e.target.value })} aria-label="Pricing subtitle" />
      </Field>
      <InspRow label="Border beam">
        <Toggle on={beam} onChange={(v) => onPatch({ beam: v })} label="Border beam" />
      </InspRow>
      <InspRow label="Highlight middle tier">
        <Toggle on={highlightMiddle} onChange={(v) => onPatch({ highlightMiddle: v })} label="Highlight middle tier" />
      </InspRow>
      <Field label="CTA link">
        <input className="insp-input mono" value={ctaHref ?? ""} onChange={(e) => onPatch({ ctaHref: e.target.value })} aria-label="Pricing CTA link" />
      </Field>
      <ItemList
        title={`${tiers.length} tiers`}
        tip="Each tier shows a name, price and feature list."
        onAdd={() => onPatch({ tiers: [...tiers, { name: "Tier", price: "$0", features: ["Feature"] }] })}
      >
        {tiers.map((t, i) => (
          <div className="insp-list-item" key={i}>
            <div className="insp-list-head">
              <span>Tier {i + 1}</span>
              <button type="button" className="blk-tool danger" aria-label={`Remove tier ${i + 1}`} onClick={() => onPatch({ tiers: removeAt(tiers, i) })}>
                <Icon name="trash" size={12} />
              </button>
            </div>
            <input className="insp-input" value={t.name} placeholder="Name" aria-label={`Tier ${i + 1} name`} onChange={(e) => setTier(i, { ...t, name: e.target.value })} />
            <div style={{ display: "flex", gap: 6 }}>
              <input className="insp-input" value={t.price} placeholder="Price" aria-label={`Tier ${i + 1} price`} onChange={(e) => setTier(i, { ...t, price: e.target.value })} />
              <input className="insp-input" value={t.period ?? ""} placeholder="/mo" aria-label={`Tier ${i + 1} period`} onChange={(e) => setTier(i, { ...t, period: e.target.value })} />
            </div>
            <textarea
              className="insp-area"
              value={t.features.join("\n")}
              placeholder="One feature per line"
              aria-label={`Tier ${i + 1} features`}
              onChange={(e) => setTier(i, { ...t, features: e.target.value.split("\n").filter((f) => f.length > 0) })}
            />
            <InspRow label="Featured tier">
              <Toggle on={t.hot ?? false} onChange={(hot) => setTier(i, { ...t, hot })} label={`Tier ${i + 1} featured`} />
            </InspRow>
          </div>
        ))}
      </ItemList>
    </>
  );
}

function ItemList({
  title,
  tip,
  onAdd,
  children,
}: {
  title: string;
  tip: string;
  onAdd: () => void;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <>
      <div className="insp-tip">{tip}</div>
      <div className="insp-list-head">
        <span>{title}</span>
      </div>
      <div className="insp-list">{children}</div>
      <button type="button" className="insp-btn" onClick={onAdd}>
        <Icon name="plus" size={13} />
        Add item
      </button>
    </>
  );
}

// ── shared settings envelope ──────────────────────────────────

function SettingsEnvelope({ block, onSettings }: { block: Block; onSettings: (patch: Partial<BlockSettings>) => void }): React.JSX.Element {
  const s: BlockSettings = block.settings ?? {};
  const isConversion = block.type === "leadmagnet" || block.type === "newsletter" || block.type === "pricing";
  return (
    <>
      <div className="insp-section">
        <div className="insp-title">Spacing &amp; style</div>
        <Field label="Top spacing">
          <Seg
            options={SPACING_OPTS.map((v) => ({ value: v, label: SPACING_LABELS[v] }))}
            value={s.spacingTop ?? "m"}
            onChange={(spacingTop) => onSettings({ spacingTop })}
            ariaLabel="Top spacing"
          />
        </Field>
        <div style={{ height: 10 }} />
        <Field label="Background">
          <Seg
            options={BG_OPTS.map((v) => ({ value: v, label: BG_LABELS[v] }))}
            value={s.background ?? "none"}
            onChange={(background) => onSettings({ background })}
            ariaLabel="Background"
          />
        </Field>
      </div>
      <div className="insp-section">
        <div className="insp-title">Animation</div>
        <Field label="Entrance">
          <Seg
            options={ANIM_OPTS.map((v) => ({ value: v, label: ANIM_LABELS[v] }))}
            value={s.animation ?? "none"}
            onChange={(animation) => onSettings({ animation })}
            ariaLabel="Entrance animation"
          />
        </Field>
        <div style={{ height: 6 }} />
        <InspRow label="Only animate once">
          <Toggle on={s.animateOnce ?? true} onChange={(animateOnce) => onSettings({ animateOnce })} label="Only animate once" />
        </InspRow>
      </div>
      <div className="insp-section">
        <div className="insp-title">Visibility rules</div>
        <InspRow label="Desktop">
          <Toggle on={s.desktop ?? true} onChange={(desktop) => onSettings({ desktop })} label="Show on desktop" />
        </InspRow>
        <InspRow label="Mobile">
          <Toggle on={s.mobile ?? true} onChange={(mobile) => onSettings({ mobile })} label="Show on mobile" />
        </InspRow>
        {isConversion ? (
          <InspRow label="Hide for subscribers">
            <Toggle on={s.hideForSubscribers ?? false} onChange={(hideForSubscribers) => onSettings({ hideForSubscribers })} label="Hide for subscribers" />
          </InspRow>
        ) : null}
      </div>
    </>
  );
}

