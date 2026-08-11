"use client";

// Global admin command palette (Cmd/Ctrl+K). Searches users, leads, and
// articles via /api/admin/search and offers quick navigation actions.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, GaugeCircle, Inbox, KanbanSquare, Search, User } from "lucide-react";

interface PaletteResults {
  users: { id: string; email: string; displayName: string | null; role: string }[];
  leads: { id: string; email: string; stage: string; source: string }[];
  articles: { id: string; title: string; status: string }[];
}

interface PaletteItem {
  key: string;
  label: string;
  hint: string;
  href: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const QUICK_ACTIONS: PaletteItem[] = [
  { key: "a-dash", label: "Go to Dashboard", hint: "Overview", href: "/admin", Icon: GaugeCircle },
  { key: "a-pipe", label: "CRM Board", hint: "Leads by stage", href: "/admin/pipeline", Icon: KanbanSquare },
  { key: "a-leads", label: "CRM Table", hint: "Filter + export leads", href: "/admin/leads", Icon: Inbox },
  { key: "a-blog", label: "New blog article", hint: "Blog OS", href: "/admin/blog/editor/new", Icon: FileText },
];

const EMPTY: PaletteResults = { users: [], leads: [], articles: [] };

export default function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PaletteResults>(EMPTY);
  const [hl, setHl] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setResults(EMPTY);
      setHl(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const query = q.trim();
    if (query.length < 2) {
      setResults(EMPTY);
      return;
    }
    const t = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(query)}`, {
          signal: ctrl.signal,
        });
        if (res.ok) setResults((await res.json()) as PaletteResults);
      } catch {
        // aborted or offline; keep previous results
      }
    }, 180);
    return () => clearTimeout(t);
  }, [q, open]);

  const items: PaletteItem[] = useMemo(() => {
    const query = q.trim().toLowerCase();
    const actions = query
      ? QUICK_ACTIONS.filter((a) => a.label.toLowerCase().includes(query))
      : QUICK_ACTIONS;
    return [
      ...actions,
      ...results.users.map((u) => ({
        key: `u-${u.id}`,
        label: u.displayName || u.email,
        hint: u.role === "admin" ? "Admin user" : "Client",
        href: `/admin/clients/${u.id}`,
        Icon: User,
      })),
      ...results.leads.map((l) => ({
        key: `l-${l.id}`,
        label: l.email,
        hint: `Lead · ${l.stage}`,
        href: `/admin/pipeline?lead=${l.id}`,
        Icon: Inbox,
      })),
      ...results.articles.map((a) => ({
        key: `b-${a.id}`,
        label: a.title,
        hint: `Article · ${a.status}`,
        href: `/admin/blog/editor/${a.id}`,
        Icon: FileText,
      })),
    ];
  }, [q, results]);

  const go = useCallback(
    (href: string) => {
      onClose();
      router.push(href);
    },
    [onClose, router],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHl((v) => Math.min(v + 1, items.length - 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHl((v) => Math.max(v - 1, 0));
      }
      if (e.key === "Enter" && items[hl]) {
        e.preventDefault();
        go(items[hl].href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items, hl, go, onClose]);

  useEffect(() => setHl(0), [items.length]);

  if (!open) return null;

  return (
    <div className="cos-palette-wrap" role="dialog" aria-modal="true" aria-label="Command palette">
      <button
        type="button"
        aria-label="Close palette"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <div className="cos-palette">
        <div className="flex items-center gap-2 pl-4">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-mute)]" aria-hidden="true" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search clients, leads, articles, or jump to..."
            aria-label="Search admin"
          />
        </div>
        <div className="results" role="listbox" aria-label="Results">
          {items.map((item, i) => (
            <button
              key={item.key}
              type="button"
              role="option"
              aria-selected={i === hl}
              className={`cos-pal-item w-full text-left ${i === hl ? "hl" : ""}`}
              onMouseEnter={() => setHl(i)}
              onClick={() => go(item.href)}
            >
              <item.Icon className="h-4 w-4 shrink-0 text-[var(--text-mute)]" aria-hidden="true" />
              <span className="ellip">{item.label}</span>
              <span className="hint">{item.hint}</span>
            </button>
          ))}
          {q.trim().length >= 2 && items.length === 0 && (
            <div className="cos-empty">
              <span className="ic" aria-hidden="true">
                <Search className="h-4 w-4" />
              </span>
              Nothing matches &quot;{q.trim()}&quot;.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

