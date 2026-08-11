"use client";

// Small client primitives for the BlockEditor + BlockInspector: a segmented
// control and a toggle switch, both ported from the design's Seg/Toggle and
// styled by block-editor.css under .blogos. Kept tiny and presentation-only.

export interface SegOption<V extends string> {
  value: V;
  label: string;
}

export function Seg<V extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: SegOption<V>[];
  value: V;
  onChange: (next: V) => void;
  ariaLabel?: string;
}): React.JSX.Element {
  return (
    <div className="seg" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          data-active={String(value === o.value)}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  label: string;
}): React.JSX.Element {
  return (
    <button
      type="button"
      className="switch"
      data-on={String(on)}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
    />
  );
}

export function InspRow({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="insp-row">
      <span>{label}</span>
      {children}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <label className="insp-field">
      <span>
        {label}
        {hint ? <span style={{ color: "var(--bos-faint)", fontWeight: 500 }}>{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

