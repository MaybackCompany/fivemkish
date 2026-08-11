export const dynamic = "force-dynamic";

import Link from "next/link";
import { BLOG_CTAS } from "@/lib/blog-qa";

// Blocks Library: the building blocks an article ACTUALLY renders with on
// the public page, with honest previews. Each card states where the block
// lives in the editor, so this doubles as the writing playbook. No fake
// drag-and-drop: blocks map to structured sections, which is what keeps
// every article SEO-complete.

interface BlockDef {
  name: string;
  where: string;
  why: string;
  preview: React.ReactNode;
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="bos-mono"
      style={{
        fontSize: 10, padding: "3px 8px", borderRadius: 999,
        background: "var(--bos-accent-soft)", color: "var(--bos-accent-strong)",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

const BLOCKS: BlockDef[] = [
  {
    name: "Quick answer",
    where: "Editor · Quick answer field",
    why: "Answers the query in the first viewport; the snippet Google and AI search quote.",
    preview: (
      <div style={{ borderLeft: "3px solid var(--bos-accent)", paddingLeft: 12 }}>
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55 }}>
          Server lag at 64 players is almost always resource misuse, not hardware. Profile with
          txAdmin, fix the top three offenders, then load-test before buying a bigger box.
        </p>
      </div>
    ),
  },
  {
    name: "Rich body (markdown)",
    where: "Editor · Body",
    why: "Headings become the table of contents and anchor links automatically.",
    preview: (
      <div style={{ fontSize: 12.5, lineHeight: 1.55 }}>
        <p style={{ margin: 0, fontWeight: 700 }}>## Diagnose before you buy</p>
        <p style={{ margin: "4px 0 0", color: "var(--bos-muted)" }}>
          Plain markdown: headings, lists, links, images with alt text, code fences.
        </p>
      </div>
    ),
  },
  {
    name: "Checklist",
    where: "Editor · Checklist section",
    why: "Scannable do-this-now value; required by QA before publish.",
    preview: (
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.7 }}>
        <li>Profile resource time in txAdmin</li>
        <li>Disable the top 3 offenders</li>
        <li>Re-test with 30+ players</li>
      </ul>
    ),
  },
  {
    name: "Comparison table",
    where: "Editor · Table section",
    why: "Structured comparison that earns featured snippets.",
    preview: (
      <table style={{ width: "100%", fontSize: 11.5, borderCollapse: "collapse" }}>
        <thead>
          <tr>
            {["Host", "Slots", "Verdict"].map((h) => (
              <th key={h} style={{ textAlign: "left", padding: "4px 6px", borderBottom: "1px solid var(--bos-border)" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style={{ padding: "4px 6px" }}>VPS</td>
            <td style={{ padding: "4px 6px" }}>64+</td>
            <td style={{ padding: "4px 6px" }}>Best value</td>
          </tr>
        </tbody>
      </table>
    ),
  },
  {
    name: "Common mistakes",
    where: "Editor · Common mistakes section",
    why: "The section readers screenshot; pure experience, zero fluff.",
    preview: (
      <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55, color: "var(--bos-muted)" }}>
        Buying 40 scripts before the framework is stable. Installing two inventories. Skipping
        load tests until launch night.
      </p>
    ),
  },
  {
    name: "Quasar opinion",
    where: "Editor · Quasar opinion section",
    why: "An actual stance. This is the E-E-A-T signal generic blogs cannot fake.",
    preview: (
      <p style={{ margin: 0, fontSize: 12.5, fontStyle: "italic", lineHeight: 1.55 }}>
        “Most owners do not need a custom framework. They need their current one configured by
        someone who has done it fifty times.”
      </p>
    ),
  },
  {
    name: "FAQ (schema)",
    where: "Editor · FAQ items",
    why: "Renders the accordion and emits FAQPage JSON-LD for rich results.",
    preview: (
      <div style={{ fontSize: 12.5 }}>
        <p style={{ margin: 0, fontWeight: 600 }}>How many scripts is too many?</p>
        <p style={{ margin: "3px 0 0", color: "var(--bos-muted)" }}>
          Past ~120 resources, every addition needs a profiling pass first.
        </p>
      </div>
    ),
  },
  {
    name: "Sources",
    where: "Editor · Sources list",
    why: "External authority links; cited guides outrank uncited ones.",
    preview: (
      <p className="bos-mono" style={{ margin: 0, fontSize: 11.5, color: "var(--bos-accent-strong)" }}>
        docs.fivem.net · tebex.io/blog · github.com/citizenfx
      </p>
    ),
  },
  {
    name: "Newsletter capture",
    where: "Automatic on every article",
    why: "Email capture mid-scroll; submissions land in Leads with the source article.",
    preview: (
      <div className="bos-row" style={{ gap: 6 }}>
        <span
          style={{
            flex: 1, height: 30, borderRadius: 8, border: "1px solid var(--bos-border)",
            display: "inline-flex", alignItems: "center", paddingLeft: 10,
            fontSize: 11.5, color: "var(--bos-muted)",
          }}
        >
          you@server.gg
        </span>
        <span className="bos-btn primary sm" style={{ pointerEvents: "none" }}>Subscribe</span>
      </div>
    ),
  },
  {
    name: "Related articles",
    where: "Editor · Related slugs (2+ required)",
    why: "Internal linking that keeps readers in the cluster and spreads authority.",
    preview: (
      <p style={{ margin: 0, fontSize: 12.5, color: "var(--bos-muted)" }}>
        Two cards under the article, pulled live from the chosen slugs.
      </p>
    ),
  },
  {
    name: "Sticky CTA bar",
    where: "Automatic when a primary CTA is set",
    why: "Bottom-edge conversion bar that follows long reads.",
    preview: (
      <div
        className="bos-row"
        style={{
          justifyContent: "space-between", border: "1px solid var(--bos-border)",
          borderRadius: 10, padding: "8px 10px", fontSize: 11.5,
        }}
      >
        <span style={{ color: "var(--bos-muted)" }}>Keep momentum…</span>
        <span className="bos-btn primary sm" style={{ pointerEvents: "none" }}>Get My Server Plan</span>
      </div>
    ),
  },
];

export default function BlocksLibraryPage() {
  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">Blocks library</h1>
          <p className="bos-page-sub">
            Every block an article renders with, and where it lives in the editor. Blocks are
            structured sections on purpose: that structure is why every article ships
            SEO-complete instead of hoping the writer remembered.
          </p>
        </div>
        <Link href="/admin/blog/articles?new=1" className="bos-btn primary">New article</Link>
      </div>

      <div className="bos-grid g3" style={{ marginTop: "var(--bos-pad)" }}>
        {BLOCKS.map((b) => (
          <div key={b.name} className="bos-card">
            <div className="bos-card-head" style={{ alignItems: "flex-start" }}>
              <div className="bos-grow">
                <div className="bos-card-title">{b.name}</div>
                <div className="bos-card-sub">{b.why}</div>
              </div>
            </div>
            <div className="bos-card-pad" style={{ paddingTop: 0 }}>
              <div
                style={{
                  border: "1px dashed var(--bos-border)", borderRadius: 10,
                  padding: 12, background: "var(--bos-surface-2, transparent)",
                }}
              >
                {b.preview}
              </div>
              <div style={{ marginTop: 10 }}>
                <Chip>{b.where}</Chip>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bos-card" style={{ marginTop: "var(--bos-pad)" }}>
        <div className="bos-card-head">
          <div>
            <div className="bos-card-title">Conversion CTAs</div>
            <div className="bos-card-sub">
              The CTA registry available as an article&apos;s primary or secondary call to action
            </div>
          </div>
        </div>
        <div className="bos-table-scroll">
          <table className="bos-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Button label</th>
                <th>Destination</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(BLOG_CTAS).map(([key, cta]) => (
                <tr key={key}>
                  <td className="bos-mono" style={{ fontSize: 12 }}>{key}</td>
                  <td style={{ fontWeight: 600 }}>{cta.label}</td>
                  <td className="bos-mono" style={{ fontSize: 12, color: "var(--bos-muted)" }}>{cta.href}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

