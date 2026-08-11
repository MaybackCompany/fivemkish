import Image from "next/image";
import {
  BookOpen,
  Boxes,
  Braces,
  Clapperboard,
  Cloud,
  Code2,
  Component,
  Cpu,
  Database,
  Download,
  FileCode,
  Gauge,
  GitBranch,
  HardDrive,
  LayoutTemplate,
  Library,
  MessageSquare,
  Palette,
  PenTool,
  Server,
  ShoppingBag,
  Sparkles,
  Tags,
  Terminal,
  TerminalSquare,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { resolveToolBrand, type ToolBrand } from "@/lib/tool-brand-logos";

// Explicit map (no dynamic imports) so the bundle stays lean and the set of
// usable iconKeys is auditable. Keys match the seed + admin picker. Unknown
// keys fall back to a generic wrench.
const ICONS: Record<string, LucideIcon> = {
  BookOpen,
  Boxes,
  Braces,
  Clapperboard,
  Cloud,
  Code2,
  Component,
  Cpu,
  Database,
  Download,
  FileCode,
  Gauge,
  GitBranch,
  HardDrive,
  LayoutTemplate,
  Library,
  MessageSquare,
  Palette,
  PenTool,
  Server,
  ShoppingBag,
  Sparkles,
  Tags,
  Terminal,
  TerminalSquare,
  Wrench,
};

/** Sorted list of selectable icon keys for the admin picker. */
export const TOOL_ICON_KEYS = Object.keys(ICONS).sort();

interface ToolIconProps {
  iconKey: string | null | undefined;
  className?: string;
  /**
   * Tool name + url. When provided, ToolIcon first tries to resolve a real
   * brand logo (resolveToolBrand) and renders that; if nothing matches it falls
   * back to the Lucide iconKey below. Omitting these (e.g. the admin icon
   * picker, audience-tab glyphs) keeps the pure-Lucide behavior.
   */
  name?: string;
  url?: string;
  /** Force the dark-surface variant (white logo) for always-dark chips where
      the Tailwind `dark:` variant is unreliable (app surface has no `.dark`). */
  onDark?: boolean;
}

// SVG/GIF marks bypass Next's optimizer (it can't resize vectors and would
// choke on animated gifs); raster brand pngs go through the optimizer normally.
function isUnoptimized(src: string): boolean {
  return src.endsWith(".svg") || src.endsWith(".gif");
}

// The site favicon for an external tool URL, used when no curated brand logo
// matches. Internal/relative urls (templates, downloads) return null and fall
// back to the Lucide glyph. Google's service degrades to a globe for unknown
// domains, so there are no broken images.
function faviconUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=64`;
  } catch {
    return null;
  }
}

// Renders a brand mark, swapping light/dark variants when both exist. The mark
// is contained in the icon box and centered; the parent <span> owns the chip
// background + rounding, so sizing stays consistent with the Lucide path.
function BrandMark({ brand, className, onDark }: { brand: ToolBrand; className: string; onDark?: boolean }) {
  if (brand.srcDark) {
    // On always-dark chips (e.g. the dashboard tool strip, --surface-2) the
    // Tailwind `dark:` variant never fires — the app surface has no `.dark`
    // ancestor — so the light mark (esx-black) ends up invisible on the dark
    // chip. Render a single white-on-dark mark instead of the theme-swap pair.
    if (onDark) {
      return (
        <span className={`inline-flex items-center justify-center ${className}`}>
          <Image
            src={brand.srcDark}
            alt={brand.label}
            width={40}
            height={40}
            unoptimized={isUnoptimized(brand.srcDark)}
            className="h-full w-full object-contain"
          />
        </span>
      );
    }
    return (
      <span className={`inline-flex items-center justify-center ${className}`}>
        <Image
          src={brand.src}
          alt={brand.label}
          width={40}
          height={40}
          unoptimized={isUnoptimized(brand.src)}
          className="h-full w-full object-contain dark:hidden"
        />
        <Image
          src={brand.srcDark}
          alt={brand.label}
          width={40}
          height={40}
          unoptimized={isUnoptimized(brand.srcDark)}
          className="hidden h-full w-full object-contain dark:block"
        />
      </span>
    );
  }
  return (
    <Image
      src={brand.src}
      alt={brand.label}
      width={40}
      height={40}
      unoptimized={isUnoptimized(brand.src)}
      className={`object-contain ${className}`}
    />
  );
}

/**
 * Hybrid tool glyph: a real brand logo when one matches the tool, otherwise the
 * curated Lucide iconKey (generic Wrench as last resort). Pass `name`/`url` to
 * enable brand resolution; pass only `iconKey` for a guaranteed Lucide glyph.
 */
export function ToolIcon({
  iconKey,
  className = "h-5 w-5",
  name,
  url,
  onDark,
}: ToolIconProps) {
  if (name && url) {
    const brand = resolveToolBrand({ name, url, iconKey });
    if (brand) return <BrandMark brand={brand} className={className} onDark={onDark} />;

    // No curated brand → use the tool's real favicon instead of a generic glyph.
    const favicon = faviconUrl(url);
    if (favicon) {
      return (
        <span className={`inline-flex items-center justify-center ${className}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={favicon}
            alt=""
            width={40}
            height={40}
            loading="lazy"
            className="h-full w-full object-contain"
            style={{ borderRadius: 4 }}
          />
        </span>
      );
    }
  }

  const Icon = (iconKey && ICONS[iconKey]) || Wrench;
  return <Icon className={className} aria-hidden="true" />;
}

