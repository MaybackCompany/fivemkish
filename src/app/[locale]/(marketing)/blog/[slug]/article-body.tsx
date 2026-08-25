import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import { isLaunchApprovedArticleHref } from "@/lib/content-launch-policy";

// Server-side processing for the static registry post bodies (posts.tsx JSX).
// Walks the rendered element tree once, injects slug ids into h2/h3 headings
// (anchor targets for the TOC + scrollspy) and collects the TOC entries.
// Content stays untouched in posts.tsx; this is a render-time concern only.

export interface TocEntry {
  id: string;
  text: string;
  level: 2 | 3;
}

interface ProcessedBody {
  node: ReactNode;
  headings: TocEntry[];
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode };
    return textOf(props.children);
  }
  return "";
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

export function processArticleBody(
  body: ReactNode,
  approvedDynamicSlugs?: ReadonlySet<string>,
): ProcessedBody {
  const headings: TocEntry[] = [];
  const used = new Set<string>();

  const uniqueId = (base: string): string => {
    const fallback = base || "section";
    let id = fallback;
    let n = 2;
    while (used.has(id)) {
      id = `${fallback}-${n}`;
      n += 1;
    }
    used.add(id);
    return id;
  };

  const walk = (node: ReactNode): ReactNode => {
    if (Array.isArray(node)) return Children.map(node, walk);
    if (!isValidElement(node)) return node;

    const el = node as ReactElement<{
      children?: ReactNode;
      href?: string;
      id?: string;
    }>;

    if (
      el.props.href &&
      !isLaunchApprovedArticleHref(el.props.href, approvedDynamicSlugs)
    ) {
      return Children.map(el.props.children, walk);
    }

    if (el.type === "h2" || el.type === "h3") {
      const text = textOf(el.props.children);
      const id = el.props.id ?? uniqueId(slugifyHeading(text));
      headings.push({ id, text, level: el.type === "h2" ? 2 : 3 });
      return cloneElement(el, { id });
    }

    if (el.props.children == null) return el;
    return cloneElement(el, undefined, Children.map(el.props.children, walk));
  };

  return { node: walk(body), headings };
}
