import { LeadMagnetForm } from "./LeadMagnetForm";

// Server-rendered conversion blocks for admin-authored articles (design: Blog
// OS .blk-pricing / .blk-magnet / .blk-steps). Each is driven by an optional
// article field and renders nothing when that field is empty, so existing
// articles are unaffected and authors opt in per guide from the editor
// inspector. Inputs are untrusted JSON/markdown — every parser is defensive and
// degrades to "render nothing" rather than throwing.

interface PricingTier {
  name: string;
  price: string;
  period?: string;
  features: string[];
  hot?: boolean;
  flag?: string;
}

interface PricingBlockData {
  heading?: string;
  sub?: string;
  badge?: string;
  tiers: PricingTier[];
}

interface LeadMagnetData {
  title: string;
  blurb?: string;
  button?: string;
  magnet?: string;
}

interface StepItem {
  title: string;
  detail?: string;
}

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

/** Parse pricingJson — accepts {heading,sub,badge,tiers[]} or a bare tier array. */
export function parsePricing(raw: string): PricingBlockData | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  const rawTiers = Array.isArray(v) ? v : Array.isArray((v as { tiers?: unknown })?.tiers) ? (v as { tiers: unknown[] }).tiers : null;
  if (!rawTiers) return null;

  const tiers: PricingTier[] = rawTiers
    .map((t): PricingTier | null => {
      if (!t || typeof t !== "object") return null;
      const o = t as Record<string, unknown>;
      const name = asString(o.name).trim();
      const price = asString(o.price).trim();
      if (!name || !price) return null;
      const features = Array.isArray(o.features)
        ? o.features.filter((f): f is string => typeof f === "string" && f.trim().length > 0).slice(0, 8)
        : [];
      return {
        name,
        price,
        period: asString(o.period).trim() || undefined,
        features,
        hot: Boolean(o.hot),
        flag: asString(o.flag).trim() || undefined,
      };
    })
    .filter((t): t is PricingTier => t !== null)
    .slice(0, 4);

  if (tiers.length === 0) return null;
  const obj = (Array.isArray(v) ? {} : (v as Record<string, unknown>)) ?? {};
  return {
    heading: asString(obj.heading).trim() || undefined,
    sub: asString(obj.sub).trim() || undefined,
    badge: asString(obj.badge).trim() || undefined,
    tiers,
  };
}

/** Parse leadMagnetJson — needs at least a title to render. */
export function parseLeadMagnet(raw: string): LeadMagnetData | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const title = asString(o.title).trim();
  if (!title) return null;
  return {
    title,
    blurb: asString(o.blurb).trim() || undefined,
    button: asString(o.button).trim() || "Send it to me",
    magnet: asString(o.magnet).trim() || "blog-lead-magnet",
  };
}

/** Parse stepsMd — "1. Title — detail" lines into an ordered step flow. */
export function parseSteps(md: string): StepItem[] {
  return md
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line): StepItem | null => {
      const text = line.replace(/^\d+[.)]\s*/, "").replace(/^[-*]\s*/, "").trim();
      if (!text) return null;
      const m = text.match(/^(.+?)\s*(?:[—–]|:|\s-\s)\s*(.+)$/);
      if (m) return { title: m[1].trim(), detail: m[2].trim() };
      return { title: text };
    })
    .filter((s): s is StepItem => s !== null)
    .slice(0, 12);
}

export function StepsBlock({ steps }: { steps: StepItem[] }) {
  if (steps.length === 0) return null;
  return (
    <div className="blk-steps">
      {steps.map((s, i) => (
        <div className="step" key={i}>
          <span className="n">{i + 1}</span>
          <div>
            <div className="t">{s.title}</div>
            {s.detail && <div className="d">{s.detail}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function PricingBlock({ data }: { data: PricingBlockData }) {
  return (
    <div className="blk-pricing beam">
      {(data.badge || data.heading || data.sub) && (
        <div className="pr-head">
          {data.badge && <span className="bos-badge">{data.badge}</span>}
          {data.heading && <h3>{data.heading}</h3>}
          {data.sub && <p>{data.sub}</p>}
        </div>
      )}
      <div className="tiers">
        {data.tiers.map((t, i) => (
          <div className={"tier" + (t.hot ? " hot" : "")} key={i}>
            {t.flag && <span className="flag">{t.flag}</span>}
            <span className="nm">{t.name}</span>
            <span className="pr">
              {t.price}
              {t.period && <small> {t.period}</small>}
            </span>
            {t.features.length > 0 && (
              <ul>
                {t.features.map((f, j) => (
                  <li key={j}>{f}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function LeadMagnetBlock({ data, articleSlug }: { data: LeadMagnetData; articleSlug: string }) {
  return (
    <div className="blk-magnet">
      <div>
        <span className="mg-badge">Free download</span>
        <h4>{data.title}</h4>
        {data.blurb && <p className="sub">{data.blurb}</p>}
      </div>
      <LeadMagnetForm articleSlug={articleSlug} magnet={data.magnet ?? "blog-lead-magnet"} button={data.button ?? "Send it to me"} />
    </div>
  );
}

