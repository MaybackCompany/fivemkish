"use client";

// Member search dropdown (Cmd/Ctrl+K). Anchored *under* the nav search input
// as part of the layout — NOT a full-screen modal. The page stays interactive;
// click-outside / ESC / blur close it, and arrow keys move the highlight.
//
// Two stacked sections:
//   1. "For you" — curated, persona-aware jumps from CURATED_SEARCHES,
//      filtered by the viewer's selectedPath and the typed text.
//   2. Live result groups from GET /api/search, grouped by source
//      (lessons / guides / tools / events / store).
//
// Positioning is owned by the parent (SearchDropdown) via a `relative`
// wrapper; this panel is `absolute` beneath the trigger. Tab is NOT trapped —
// focus flows naturally and leaving the container closes the panel.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  Code2,
  CornerDownLeft,
  FileDown,
  GraduationCap,
  MessageCircle,
  MessageSquare,
  PlayCircle,
  Search,
  Server,
  Users,
  Video,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { localizedPath } from "@/lib/member-navigation";
import { normalizePath, type UserPath } from "@/lib/user-path";
import {
  curatedForPersona,
  curatedHaystack,
  type CuratedSearch,
} from "@/lib/search-curated";

// Unified search contract (mirrors src/app/api/search/route.ts).
type SearchHitType =
  | "course"
  | "tool"
  | "event"
  | "resource"
  | "lesson";

interface SearchHit {
  type: SearchHitType;
  title: string;
  subtitle: string;
  /** Locale-relative path (leading slash, no locale) or absolute URL. */
  href: string;
  /** Lucide icon name (string so server + client agree). */
  icon: string;
}

interface SearchGroup {
  type: SearchHitType;
  label: string;
  results: SearchHit[];
}

interface SearchResponse {
  groups?: SearchGroup[];
}

// Explicit icon map (no dynamic imports) so the bundle stays lean and the set
// of usable icon names is auditable. Covers every name emitted by the curated
// registry + the search API. Unknown names fall back to a wrench.
const ICONS: Record<string, LucideIcon> = {
  BookOpen,
  CalendarClock,
  Code2,
  FileDown,
  GraduationCap,
  MessageCircle,
  MessageSquare,
  PlayCircle,
  Server,
  Users,
  Video,
  Wrench,
};

function iconFor(name: string | undefined): LucideIcon {
  return (name && ICONS[name]) || Wrench;
}

// A single resolved row, regardless of source (curated or live).
interface PaletteRow {
  key: string;
  label: string;
  hint: string;
  Icon: LucideIcon;
  /** What activating the row does. */
  action:
    | { kind: "navigate"; href: string }
    | { kind: "external"; href: string }
    | { kind: "query"; term: string };
}

interface PaletteSection {
  id: string;
  label: string;
  rows: PaletteRow[];
}

function isExternal(href: string): boolean {
  return href.startsWith("http://") || href.startsWith("https://");
}

// Map a curated entry to a row. `route` navigates (locale-wrapped at activation
// time), `external` opens a new tab, `query` seeds the live search box.
function curatedToRow(entry: CuratedSearch): PaletteRow {
  const base = {
    key: `curated-${entry.id}`,
    label: entry.label,
    hint: entry.hint ?? "",
    Icon: iconFor(entry.iconKey),
  };
  if (entry.kind === "route") {
    return { ...base, action: { kind: "navigate", href: entry.value } };
  }
  if (entry.kind === "external") {
    return { ...base, action: { kind: "external", href: entry.value } };
  }
  return { ...base, action: { kind: "query", term: entry.value } };
}

// Map a live search hit to a row. Tool/resource hrefs may already be absolute
// (external); everything else is locale-relative and wrapped at activation.
function hitToRow(hit: SearchHit, index: number): PaletteRow {
  const external = isExternal(hit.href);
  return {
    key: `hit-${hit.type}-${index}-${hit.href}`,
    label: hit.title,
    hint: hit.subtitle,
    Icon: iconFor(hit.icon),
    action: external
      ? { kind: "external", href: hit.href }
      : { kind: "navigate", href: hit.href },
  };
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  /** The viewer's selectedPath; gates the "For you" curated section. */
  selectedPath: string | null;
}

export function CommandPalette({
  open,
  onClose,
  selectedPath,
}: CommandPaletteProps) {
  const router = useRouter();
  const locale = useLocale();
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [hl, setHl] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const persona: UserPath = normalizePath(selectedPath);

  // Reset + focus the input when the panel opens. No focus restore here — the
  // parent (SearchDropdown) returns focus to the trigger on close so keyboard
  // users land back on the search affordance, not on a removed input.
  useEffect(() => {
    if (!open) return;
    setQ("");
    setGroups([]);
    setLoading(false);
    setHl(0);
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  // Debounced live search against the unified index.
  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (term.length < 2) {
      abortRef.current?.abort();
      setGroups([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
          signal: ctrl.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as SearchResponse;
          setGroups(Array.isArray(data.groups) ? data.groups : []);
        } else {
          setGroups([]);
        }
      } catch {
        // Aborted or offline; keep whatever is shown.
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [q, open]);

  // Curated "For you" rows: persona-gated, then text-filtered against the
  // label + hint + keywords haystack.
  const curatedRows = useMemo<PaletteRow[]>(() => {
    const term = q.trim().toLowerCase();
    const entries = curatedForPersona(persona).filter((entry) =>
      term ? curatedHaystack(entry).includes(term) : true,
    );
    return entries.map(curatedToRow);
  }, [persona, q]);

  // Live result rows, one section per group.
  const liveSections = useMemo<PaletteSection[]>(() => {
    return groups
      .filter((g) => g.results.length > 0)
      .map((g) => ({
        id: `group-${g.type}`,
        label: g.label,
        rows: g.results.map(hitToRow),
      }));
  }, [groups]);

  // Assemble the flat, ordered section list: curated first, then live groups.
  const sections = useMemo<PaletteSection[]>(() => {
    const out: PaletteSection[] = [];
    if (curatedRows.length > 0) {
      out.push({ id: "for-you", label: "For you", rows: curatedRows });
    }
    out.push(...liveSections);
    return out;
  }, [curatedRows, liveSections]);

  // Flatten for keyboard nav; track each row's section for rendering.
  const flatRows = useMemo<PaletteRow[]>(
    () => sections.flatMap((s) => s.rows),
    [sections],
  );

  // Clamp the highlight whenever the row set changes.
  useEffect(() => {
    setHl((v) => (flatRows.length === 0 ? 0 : Math.min(v, flatRows.length - 1)));
  }, [flatRows.length]);

  const activate = useCallback(
    (row: PaletteRow) => {
      const { action } = row;
      if (action.kind === "query") {
        setQ(action.term);
        setHl(0);
        inputRef.current?.focus();
        return;
      }
      if (action.kind === "external") {
        window.open(action.href, "_blank", "noopener,noreferrer");
        onClose();
        return;
      }
      onClose();
      router.push(localizedPath(locale, action.href));
    },
    [locale, onClose, router],
  );

  // Keyboard: arrows move the highlight, Enter activates, Escape closes.
  // Tab is deliberately NOT trapped — focus flows naturally out of the panel,
  // and the parent's focusout handler closes it when focus leaves the wrapper.
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (flatRows.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHl((v) => (v + 1) % flatRows.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHl((v) => (v - 1 + flatRows.length) % flatRows.length);
      } else if (e.key === "Enter") {
        const row = flatRows[hl];
        if (row) {
          e.preventDefault();
          activate(row);
        }
      }
    },
    [activate, flatRows, hl, onClose],
  );

  // Scroll the highlighted row into view.
  useEffect(() => {
    if (!open) return;
    const row = flatRows[hl];
    if (!row) return;
    const el = document.getElementById(`cmdk-row-${row.key}`);
    el?.scrollIntoView({ block: "nearest" });
  }, [hl, flatRows, open]);

  if (!open) return null;

  const term = q.trim();
  const showEmpty = term.length >= 2 && !loading && flatRows.length === 0;

  // Running index so each row knows its position in the flat list (for the
  // active highlight + aria-selected).
  let rowIndex = -1;

  return (
    <div
      // Anchored dropdown: absolutely positioned beneath the trigger by the
      // `relative` parent. Sits above the nav shell (z-50) without covering the
      // whole viewport, so the page behind stays interactive.
      className="absolute left-0 right-0 top-[calc(100%+8px)] z-[60] flex max-h-[min(70vh,520px)] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-150"
      onKeyDown={onKeyDown}
    >
      {/* Search row */}
      <div className="flex items-center gap-2.5 border-b border-border px-3.5">
        <Search
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setHl(0);
          }}
          placeholder="Search lessons, guides, tools, events..."
          aria-label="Search"
          aria-controls="cmdk-listbox"
          aria-activedescendant={
            flatRows[hl] ? `cmdk-row-${flatRows[hl].key}` : undefined
          }
          role="combobox"
          aria-expanded
          autoComplete="off"
          spellCheck={false}
          className="h-11 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        {loading && (
          <div
            className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/20 border-t-accent motion-safe:animate-spin"
            aria-hidden="true"
          />
        )}
      </div>

      {/* Results */}
      <div
        id="cmdk-listbox"
        role="listbox"
        aria-label="Search results"
        className="min-h-0 flex-1 overflow-y-auto p-2"
      >
        {sections.map((section) => (
          <div key={section.id} className="mb-1 last:mb-0">
            <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {section.label}
            </p>
            {section.rows.map((row) => {
              rowIndex += 1;
              const isActive = rowIndex === hl;
              const external = row.action.kind === "external";
              return (
                <button
                  key={row.key}
                  id={`cmdk-row-${row.key}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseMove={() => setHl(flatRows.indexOf(row))}
                  onClick={() => activate(row)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-[background-color] duration-150 focus-visible:outline-none ${
                    isActive ? "bg-muted" : "hover:bg-muted/60"
                  }`}
                >
                  <row.Icon
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {row.label}
                    </span>
                    {row.hint && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {row.hint}
                      </span>
                    )}
                  </span>
                  {external ? (
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  ) : isActive ? (
                    <CornerDownLeft
                      className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}

        {showEmpty && (
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
            <span
              className="grid h-10 w-10 place-content-center rounded-lg border border-border bg-muted"
              aria-hidden="true"
            >
              <Search className="h-4 w-4 text-muted-foreground" />
            </span>
            <p className="text-sm text-muted-foreground">
              Nothing matches &quot;{term}&quot;.
            </p>
          </div>
        )}

        {!showEmpty && flatRows.length === 0 && term.length < 2 && (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            Start typing to search the workspace.
          </p>
        )}
      </div>
    </div>
  );
}

