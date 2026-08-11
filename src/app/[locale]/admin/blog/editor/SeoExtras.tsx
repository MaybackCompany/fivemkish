"use client";

// Editor SEO extras (real data, no mock): a keyword-density gauge computed from
// the article's own body + a copyable BlogPosting JSON-LD built from the live
// fields. Mirrors the source design's SEO Center density gauge + schema panel.

import { useState } from "react";
import { SITE_URL } from "@/lib/seo-meta";

interface SeoExtrasProps {
  keyword: string; // targetQueryTheme (first phrase used)
  body: string; // concatenated article copy
  title: string;
  metaTitle: string;
  metaDescription: string;
  slug: string;
  authorName: string;
  heroImage: string;
  ogImage: string;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function keywordDensity(keyword: string, body: string): { pct: number; occ: number; total: number } {
  const total = (body.trim().match(/\S+/g) ?? []).length;
  const phrase = (keyword.split(",")[0] ?? "").trim().toLowerCase();
  if (!phrase || total === 0) return { pct: 0, occ: 0, total };
  const phraseWords = phrase.split(/\s+/).length;
  // Match the phrase as whole words (\b), so "esx" doesn't match inside
  // "esxample" and inflate the count.
  const occ = (body.toLowerCase().match(new RegExp(`\\b${escapeRe(phrase)}\\b`, "g")) ?? []).length;
  return { pct: (occ * phraseWords) / total * 100, occ, total };
}

function DensityGauge({ pct }: { pct: number }): React.JSX.Element {
  // healthy zone 0.5–1.5%; gauge scale tops out at 2.5%.
  const marker = Math.min(100, (pct / 2.5) * 100);
  const tone = pct < 0.5 ? "Too thin" : pct > 1.5 ? "Stuffing risk" : "Healthy";
  return (
    <div className="bos-col" style={{ gap: 6 }}>
      <div className="bos-row" style={{ justifyContent: "space-between", fontSize: 12 }}>
        <span style={{ color: "var(--bos-muted)" }}>Keyword density</span>
        <span style={{ fontWeight: 600 }}>{pct.toFixed(2)}% · {tone}</span>
      </div>
      <div
        style={{
          position: "relative",
          height: 8,
          borderRadius: 99,
          background: "linear-gradient(90deg, #f59e0b33 0 20%, #10b98133 20% 60%, #ef444433 60% 100%)",
        }}
      >
        <span
          style={{
            position: "absolute",
            left: `${marker}%`,
            top: -3,
            width: 3,
            height: 14,
            borderRadius: 2,
            background: "var(--bos-ink, #111)",
            transform: "translateX(-50%)",
          }}
        />
      </div>
      <div className="bos-row" style={{ justifyContent: "space-between", fontSize: 10.5, color: "var(--bos-faint)" }}>
        <span>Too thin</span>
        <span style={{ color: "#10b981", fontWeight: 600 }}>Healthy 0.5–1.5%</span>
        <span>Stuffing</span>
      </div>
    </div>
  );
}

export default function SeoExtras({
  keyword,
  body,
  title,
  metaTitle,
  metaDescription,
  slug,
  authorName,
  heroImage,
  ogImage,
}: SeoExtrasProps): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const { pct, occ, total } = keywordDensity(keyword, body);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: metaTitle.trim() || title.trim() || "Untitled article",
    description: metaDescription.trim(),
    mainEntityOfPage: { "@type": "WebPage", "@id": `${SITE_URL}/blog/${slug || "your-slug"}` },
  };
  const image = ogImage.trim() || heroImage.trim();
  if (image) jsonLd.image = image;
  if (authorName.trim()) jsonLd.author = { "@type": "Person", name: authorName.trim() };
  const pretty = JSON.stringify(jsonLd, null, 2);

  const copy = (): void => {
    if (!navigator.clipboard) return; // unavailable on insecure/legacy contexts
    navigator.clipboard.writeText(pretty).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      },
      () => setCopied(false),
    );
  };

  return (
    <div className="bos-col" style={{ gap: 14 }}>
      <DensityGauge pct={pct} />
      <p className="bos-tip" style={{ margin: 0 }}>
        {keyword.trim()
          ? `“${(keyword.split(",")[0] ?? "").trim()}” appears ${occ}× in ${total} words.`
          : "Set a target query theme to measure keyword density."}
      </p>

      <div>
        <div className="bos-row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <span className="bos-stat-label">BlogPosting JSON-LD</span>
          <button type="button" className="bos-btn sm ghost" onClick={copy}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre
          className="bos-mono"
          style={{
            margin: 0,
            maxHeight: 220,
            overflow: "auto",
            fontSize: 11,
            lineHeight: 1.5,
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid var(--bos-border)",
            background: "var(--bos-panel-2)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {pretty}
        </pre>
      </div>
    </div>
  );
}

