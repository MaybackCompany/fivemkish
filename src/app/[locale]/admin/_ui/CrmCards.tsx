import type { ReactNode } from "react";
import Link from "next/link";
import type { Tone } from "./cells";

/* Cards engine — mirrors the design's GENERIC CARDS template
   (icon tile + title/sub + status pill + 3 stats + optional progress + CTA). */

export interface CardStat {
  label: string;
  value: string;
}

export interface CardSpec {
  id: string;
  icon: ReactNode;
  title: string;
  sub?: string;
  status?: { label: string; tone: Tone };
  stats?: CardStat[];
  progress?: { label?: string; pct: number };
  meta?: string;
  cta?: { label: string; href?: string; onClick?: () => void };
  /** Extra controls rendered in the footer left of the CTA (toggles, edit/delete). */
  footerExtra?: ReactNode;
  onClick?: () => void;
}

export interface CrmCardsProps {
  toolbarLeft?: ReactNode;
  toolbarRight?: ReactNode;
  items: CardSpec[];
  empty?: ReactNode;
}

const TONE: Record<Tone, string> = { default: "", accent: "accent", ok: "ok", warn: "warn", crit: "crit" };

export function CrmCards({ toolbarLeft, toolbarRight, items, empty }: CrmCardsProps) {
  return (
    <div>
      {(toolbarLeft || toolbarRight) && (
        <div className="crmx-toolbar">
          {toolbarLeft}
          <span className="spacer" />
          {toolbarRight}
        </div>
      )}

      {items.length === 0 ? (
        <div className="crmx-panel">
          <div className="crmx-lempty">{empty ?? "Nothing here yet."}</div>
        </div>
      ) : (
        <div className="crmx-cardgrid">
          {items.map((c) => (
            <div key={c.id} className="crmx-pcard">
              <div className="crmx-pcard-top">
                <span className="crmx-pcard-ic">{c.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="crmx-pcard-title">{c.title}</div>
                  {c.sub ? <div className="crmx-pcard-sub">{c.sub}</div> : null}
                </div>
                {c.status ? <span className={`crmx-pill ${TONE[c.status.tone]}`}>{c.status.label}</span> : null}
              </div>

              {c.stats && c.stats.length > 0 ? (
                <div className="crmx-pcard-stats">
                  {c.stats.map((st, i) => (
                    <div key={i} style={{ minWidth: 0 }}>
                      <div className="crmx-pcard-stat-val">{st.value}</div>
                      <div className="crmx-pcard-stat-lbl">{st.label}</div>
                    </div>
                  ))}
                </div>
              ) : null}

              {c.progress ? (
                <div>
                  <div className="crmx-pcard-prog-top">
                    <span>{c.progress.label ?? "Progress"}</span>
                    <span className="mono">{Math.round(c.progress.pct)}%</span>
                  </div>
                  <div className="crmx-pcard-bar">
                    <div style={{ width: `${Math.max(0, Math.min(100, c.progress.pct))}%` }} />
                  </div>
                </div>
              ) : null}

              {(c.meta || c.cta || c.footerExtra) && (
                <div className="crmx-pcard-foot">
                  <span className="crmx-pcard-meta">{c.meta}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {c.footerExtra}
                    {c.cta ? (
                      c.cta.href ? (
                        <Link href={c.cta.href} className="crmx-pcard-cta">
                          {c.cta.label}
                        </Link>
                      ) : (
                        <button type="button" className="crmx-pcard-cta" onClick={c.cta.onClick}>
                          {c.cta.label}
                        </button>
                      )
                    ) : null}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

