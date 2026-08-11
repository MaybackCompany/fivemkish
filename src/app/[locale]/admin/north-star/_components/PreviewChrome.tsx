import type { ReactNode } from "react";
import Link from "next/link";

export type NorthStarPreviewHref = `/admin/north-star${string}`;

export function NorthStarPreviewBanner() {
  return (
    <aside className="ns-preview-banner" aria-label="Internal preview restrictions">
      <span className="ns-preview-banner-label">Admin-only draft</span>
      <p>
        Phase-1 gate active. Production homepage, pricing, commercial terms and checkout stay
        unchanged. Nothing in this suite is approved for promotion.
      </p>
      <span className="ns-preview-banner-data">Sample data only</span>
    </aside>
  );
}

export function NorthStarPreviewFooter() {
  return (
    <footer className="ns-preview-footer">
      <div>
        <strong>Promotion remains locked.</strong>
        <p>
          Gate evidence starts a route and commercial-terms review. It does not activate this
          architecture automatically.
        </p>
      </div>
      <Link href="/admin/north-star">Return to the control board</Link>
    </footer>
  );
}

export function PreviewActionLink({
  href,
  label,
  variant = "primary",
}: {
  href: NorthStarPreviewHref;
  label: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link
      href={href}
      className={`ns-preview-action ns-preview-action-${variant}`}
      title="Internal preview navigation only. No checkout, form or mutation is connected."
    >
      Preview action: {label}
    </Link>
  );
}

export function HypothesisBadge({ children = "Hypothesis" }: { children?: ReactNode }) {
  return <span className="ns-preview-hypothesis">{children}</span>;
}

export function PreviewDisclosure({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <aside className="ns-preview-disclosure" aria-label={title}>
      <strong>{title}</strong>
      <div>{children}</div>
    </aside>
  );
}

