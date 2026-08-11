// Row editor for sourcesJson ([{label,url}]). Keeps the JSON string as the
// single source of truth so the save payload stays unchanged.

interface SourceRow {
  label: string;
  url: string;
}

interface SourcesEditorProps {
  value: string;
  onChange: (json: string) => void;
}

function parseSources(json: string): SourceRow[] {
  try {
    const v: unknown = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    return v
      .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
      .map((s) => ({ label: String(s.label ?? ""), url: String(s.url ?? "") }));
  } catch {
    return [];
  }
}

const rowInputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function SourcesEditor({ value, onChange }: SourcesEditorProps) {
  const rows = parseSources(value);
  const write = (next: SourceRow[]) => onChange(JSON.stringify(next));

  return (
    <div className="space-y-2">
      {rows.length === 0 && (
        <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
          No sources yet. Cite docs, benchmarks, or official announcements.
        </p>
      )}
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            className={rowInputCls + " w-[38%]"}
            placeholder="Label"
            value={row.label}
            onChange={(e) => write(rows.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)))}
          />
          <input
            className={rowInputCls}
            placeholder="https://..."
            value={row.url}
            onChange={(e) => write(rows.map((r, j) => (j === i ? { ...r, url: e.target.value } : r)))}
          />
          <button
            type="button"
            aria-label={`Remove source ${i + 1}`}
            onClick={() => write(rows.filter((_, j) => j !== i))}
            className="shrink-0 rounded-lg border border-border px-2 py-2 text-xs text-muted-foreground hover:border-destructive hover:text-destructive"
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => write([...rows, { label: "", url: "" }])}
        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        + Add source
      </button>
    </div>
  );
}

