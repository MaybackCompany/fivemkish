import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ReactNode } from "react";
import * as runtime from "react/jsx-runtime";
import { compile, run } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import { useMDXComponents as getMDXComponents } from "@/mdx-components";

export interface TocItem {
  href: string;
  label: string;
}

export interface LessonPreview {
  /** Rendered first section, or null when it could not be safely extracted. */
  freeContent: ReactNode | null;
  /** TOC sections the free portion covers (1 = intro + first section, 0 = intro
   *  only or nothing). Drives which headings the paywall lists as still-locked. */
  sectionsShown: number;
}

const contentDir = path.join(process.cwd(), "src", "content", "lessons");

/**
 * Index every top-level Markdown section heading (`## …`) in the raw MDX source,
 * skipping anything inside fenced code blocks so a `## comment` in a snippet is
 * never mistaken for a section boundary.
 */
function sectionHeadingLines(lines: string[]): number[] {
  const heads: number[] = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence && /^## (?!#)/.test(line)) heads.push(i);
  }
  return heads;
}

/**
 * Build a first-section preview for a gated lesson. Reads the raw MDX, keeps
 * only the intro and first section (so paid sections never reach the HTML), and
 * compiles that slice with the same MDX runtime the full page uses. Any failure
 * (an unclosed component across the cut, a compile error) degrades to
 * outline-only — never the full body, never a crash.
 */
export async function buildLessonPreview(
  slug: string,
  _toc: TocItem[],
): Promise<LessonPreview> {
  let source: string;
  try {
    source = await readFile(path.join(contentDir, `${slug}.mdx`), "utf8");
  } catch {
    return { freeContent: null, sectionsShown: 0 };
  }

  const lines = source.split("\n");
  const heads = sectionHeadingLines(lines);

  let freeSource: string;
  let sectionsShown: number;
  if (heads.length >= 2) {
    freeSource = lines.slice(0, heads[1]).join("\n");
    sectionsShown = 1;
  } else if (heads.length === 1) {
    // One section only: serve the intro before it, never the section body.
    freeSource = lines.slice(0, heads[0]).join("\n");
    sectionsShown = 0;
  } else {
    return { freeContent: null, sectionsShown: 0 };
  }

  try {
    const compiled = await compile(freeSource, {
      outputFormat: "function-body",
      remarkPlugins: [remarkGfm],
    });
    const { default: Content } = await run(compiled, {
      ...runtime,
      baseUrl: import.meta.url,
    });
    return {
      freeContent: <Content components={getMDXComponents()} />,
      sectionsShown,
    };
  } catch {
    return { freeContent: null, sectionsShown: 0 };
  }
}

