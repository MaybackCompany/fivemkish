/* eslint-disable @next/next/no-img-element */
// Small linked chip for an external tool: logo (or brand-color monogram
// tile) + name, opening the official docs/download page. Server-safe.
// Used on roadmap steps (quiz result + dashboard) and resource surfaces.

import { getTool } from "@/lib/tool-registry";

interface ToolBadgeProps {
  toolId: string;
  /** "chip" = inline pill (default); "card" = larger tile with blurb */
  variant?: "chip" | "card";
}

function Monogram({ name, color }: { name: string; color: string }) {
  const initials = name
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-[7px] font-bold text-white"
      style={{ backgroundColor: color }}
    >
      {initials}
    </span>
  );
}

export function ToolBadge({ toolId, variant = "chip" }: ToolBadgeProps) {
  const tool = getTool(toolId);
  if (!tool) return null;

  const mark = tool.mark ? (
    <img
      src={tool.mark}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      className="h-4 w-4 shrink-0 object-contain"
    />
  ) : (
    <Monogram name={tool.name} color={tool.color} />
  );

  if (variant === "card") {
    return (
      <a
        href={tool.url}
        target="_blank"
        rel="noopener noreferrer"
        title={tool.blurb}
        className="group flex items-center gap-2.5 rounded-lg border border-border bg-secondary/40 px-3 py-2 transition-colors duration-150 hover:border-accent/40 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {mark}
        <span className="min-w-0">
          <span className="block truncate text-xs font-medium text-foreground">
            {tool.name}
          </span>
          <span className="block truncate text-[10px] text-muted-foreground">
            {tool.blurb}
          </span>
        </span>
      </a>
    );
  }

  return (
    <a
      href={tool.url}
      target="_blank"
      rel="noopener noreferrer"
      title={`${tool.name} — ${tool.blurb}`}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/50 py-0.5 ps-1.5 pe-2.5 text-[11px] font-medium text-muted-foreground transition-colors duration-150 hover:border-accent/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {mark}
      {tool.name}
    </a>
  );
}

