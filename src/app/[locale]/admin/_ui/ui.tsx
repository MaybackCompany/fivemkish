import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/* Small shared chrome for admin panels — page header, filter chip, pager.
   Pixel-matched to the FiveM Coach CRM design. */

export function PageHeader({
  icon,
  title,
  sub,
  actions,
}: {
  icon?: ReactNode;
  title: string;
  sub?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="crmx-phead">
      {icon ? <span className="crmx-phead-ic">{icon}</span> : null}
      <div style={{ minWidth: 0 }}>
        <h1>{title}</h1>
        {sub ? <div className="sub">{sub}</div> : null}
      </div>
      {actions ? (
        <>
          <span className="spacer" />
          {actions}
        </>
      ) : null}
    </div>
  );
}

export function CrmChip({
  children,
  selected,
  onClick,
  icon,
}: {
  children: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  icon?: ReactNode;
}) {
  return (
    <button type="button" className={`crmx-chip ${selected ? "selected" : ""}`} onClick={onClick}>
      {icon ?? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      )}
      {children}
    </button>
  );
}

export function Pager({
  text,
  page,
  totalPages,
  onPrev,
  onNext,
}: {
  text: string;
  page: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="crmx-lfoot">
      <span className="count">{text}</span>
      <div className="crmx-pager">
        <button type="button" className="crmx-pager-btn" onClick={onPrev} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button type="button" className="crmx-pager-btn" onClick={onNext} disabled={page >= totalPages} aria-label="Next page">
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function FootCount({ children }: { children: ReactNode }) {
  return (
    <div className="crmx-lfoot">
      <span className="count">{children}</span>
    </div>
  );
}

