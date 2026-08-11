"use client";

import type { ReactNode } from "react";
import { X, ChevronDown } from "lucide-react";

/* Unified create/edit modal — the design's MODAL template.
   Header (title + sub + close) · body (field stack) · surface-2 footer
   (Cancel + accent CTA). One look for every form in the admin. */

export function CrmModal({
  open,
  title,
  sub,
  onClose,
  onSubmit,
  submitLabel = "Save",
  submitting,
  cancelLabel = "Cancel",
  error,
  wide,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  sub?: string;
  onClose: () => void;
  onSubmit?: () => void;
  submitLabel?: string;
  submitting?: boolean;
  cancelLabel?: string;
  error?: string | null;
  wide?: boolean;
  children: ReactNode;
  /** Override the default Cancel/CTA footer. */
  footer?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="crmx-modal-wrap" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <form
        className={`crmx-modal ${wide ? "wide" : ""}`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.();
        }}
      >
        <div className="crmx-modal-head">
          <div>
            <div className="ttl">{title}</div>
            {sub ? <div className="sub">{sub}</div> : null}
          </div>
          <button type="button" className="crmx-modal-x" onClick={onClose} aria-label="Close">
            <X className="h-[15px] w-[15px]" aria-hidden="true" />
          </button>
        </div>
        <div className="crmx-modal-body">
          {children}
          {error ? <p className="crmx-modal-err" role="alert">{error}</p> : null}
        </div>
        {footer ?? (
          <div className="crmx-modal-foot">
            <button type="button" className="cos-btn" onClick={onClose}>
              {cancelLabel}
            </button>
            <button type="submit" className="cos-btn primary" disabled={submitting}>
              {submitting ? "Saving…" : submitLabel}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

export function CrmField({
  label,
  full,
  hint,
  htmlFor,
  children,
}: {
  label?: string;
  full?: boolean;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className={`crmx-field ${full ? "full" : ""}`}>
      {label ? (
        <label className="lbl" htmlFor={htmlFor}>
          {label}
        </label>
      ) : null}
      {children}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function CrmInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`crmx-inp ${props.className ?? ""}`} />;
}

export function CrmTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`crmx-inp ${props.className ?? ""}`} />;
}

export function CrmSelect({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span style={{ position: "relative", display: "block" }}>
      <select {...props} className={`crmx-inp ${props.className ?? ""}`}>
        {children}
      </select>
      <ChevronDown
        className="h-3.5 w-3.5"
        aria-hidden="true"
        style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "var(--c-muted)", pointerEvents: "none" }}
      />
    </span>
  );
}

export function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label?: string }) {
  return (
    <button type="button" className="crmx-toggle" data-on={on ? "1" : "0"} onClick={onClick} role="switch" aria-checked={on} aria-label={label}>
      <span className="knob" />
    </button>
  );
}

