import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { PublicTool } from "@/lib/tools-config";
import { localizedPath } from "@/lib/member-navigation";
import { ToolIcon } from "./ToolIcon";

interface ToolCardProps {
  tool: PublicTool;
  locale: string;
}

function isExternal(url: string): boolean {
  return /^https?:\/\//.test(url);
}

export function ToolCard({ tool, locale }: ToolCardProps) {
  const external = isExternal(tool.url);
  const href = external ? tool.url : localizedPath(locale, tool.url);

  // Featured tools get the accent-bordered surface-2 treatment (matches the
  // Store "recommended" card); the rest sit on a quiet card surface.
  const cardCls = tool.featured
    ? "border-accent/40 bg-[var(--surface-2)]"
    : "border-border bg-card hover:border-border-strong";

  return (
    <Link
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`group flex h-full flex-col rounded-[var(--r-card)] border p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${cardCls}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--r-ctl)] border ${
            tool.featured
              ? "border-accent/40 bg-[var(--accent-tint-strong)] text-accent"
              : "border-border bg-muted text-muted-foreground group-hover:text-foreground"
          }`}
        >
          <ToolIcon iconKey={tool.iconKey} name={tool.name} url={tool.url} onDark={!tool.featured} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-display text-[15px] font-semibold text-foreground">
              {tool.name}
            </h3>
            {tool.featured ? (
              <span className="shrink-0 rounded-full bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-accent">
                Pick
              </span>
            ) : null}
          </div>
          {tool.category ? (
            <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
              {tool.category}
            </span>
          ) : null}
        </div>
      </div>

      <p className="mt-3 line-clamp-3 text-[13.5px] leading-relaxed text-muted-foreground">
        {tool.description}
      </p>

      <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[13px] font-semibold text-[var(--orange-text)]">
        {external ? "Open" : "Go"}
        <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </Link>
  );
}

