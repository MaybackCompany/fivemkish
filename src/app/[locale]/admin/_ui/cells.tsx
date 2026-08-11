import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/* Cell descriptors for the CrmList table engine — mirrors the design's
   cellEntity / cellText / cellMono / cellBadge / cellStatus / cellValue
   helpers. `node` is an escape hatch for panel-specific widgets
   (health badges, action buttons, inline editors). */

export type Tone = "default" | "accent" | "ok" | "warn" | "crit";

export type CellSpec =
  | { k: "entity"; init?: string; img?: string | null; name: string; sub?: string }
  | { k: "text"; text: string; sub?: string; strong?: boolean; color?: string }
  | { k: "mono"; text: string; color?: string }
  | { k: "badge"; text: string; tone?: Tone }
  | { k: "status"; label: string; tone: Tone }
  | { k: "value"; text: string; align?: "left" | "right"; color?: string }
  | { k: "chevron" }
  | { k: "node"; node: ReactNode };

export function planColor(plan: string | null | undefined): string | undefined {
  const p = (plan ?? "").toLowerCase();
  if (p.includes("enterprise")) return "var(--c-accent)";
  if (p.includes("elite")) return "var(--c-text-2)";
  if (p.includes("trial")) return "var(--c-accent-2)";
  if (p.includes("pro") || p.includes("builder")) return "var(--c-muted)";
  return undefined;
}

function dash(v: string | null | undefined): string {
  return v == null || v === "" ? "—" : String(v);
}

export function CrmCell({ cell }: { cell: CellSpec }) {
  switch (cell.k) {
    case "entity":
      return (
        <span className="crmx-cell-entity">
          {cell.img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cell.img} alt="" className="crmx-init" width={28} height={28} />
          ) : cell.init ? (
            <span className="crmx-init" aria-hidden="true">{cell.init}</span>
          ) : null}
          <span style={{ minWidth: 0 }}>
            <span className="crmx-cell-name">{cell.name}</span>
            {cell.sub ? <span className="crmx-cell-sub">{cell.sub}</span> : null}
          </span>
        </span>
      );
    case "text":
      return (
        <span style={{ minWidth: 0 }}>
          <span className={`crmx-cell-text ${cell.strong ? "strong" : ""}`} style={cell.color ? { color: cell.color, fontWeight: 600 } : undefined}>
            {dash(cell.text)}
          </span>
          {cell.sub ? <span className="crmx-cell-sub">{cell.sub}</span> : null}
        </span>
      );
    case "mono":
      return <span className="crmx-cell-mono" style={cell.color ? { color: cell.color } : undefined}>{dash(cell.text)}</span>;
    case "badge":
      return (
        <span>
          <span className={`crmx-pill ${cell.tone && cell.tone !== "default" ? cell.tone : ""}`}>{cell.text}</span>
        </span>
      );
    case "status":
      return (
        <span>
          <span className={`crmx-pill ${cell.tone !== "default" ? cell.tone : ""}`}>
            <span className="dot" />
            {cell.label}
          </span>
        </span>
      );
    case "value":
      return (
        <span className={`crmx-cell-val ${cell.align === "right" ? "right" : ""}`} style={cell.color ? { color: cell.color } : undefined}>
          {dash(cell.text)}
        </span>
      );
    case "chevron":
      return (
        <span className="crmx-chev">
          <ChevronRight className="h-[15px] w-[15px]" aria-hidden="true" />
        </span>
      );
    case "node":
      return <>{cell.node}</>;
  }
}

