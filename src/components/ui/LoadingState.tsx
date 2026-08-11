import Image from "next/image";
import type { ReactElement } from "react";
import { BoundaryScreen } from "./BoundaryScreen";
import { RingSpinner } from "@/components/vendor/kokonutui/RingSpinner";

// The one honest loading state: brand mark inside a spinner + label. Shows ONLY
// while loading (route loading.tsx, Suspense fallbacks, client fetch gates),
// never as decoration. Motion-reduce keeps it static; the label carries meaning.
// "page" fills the viewport via BoundaryScreen (brand glow, no black cut-off);
// "panel"/"inline" sit inline within existing content.
// Spinner visual = vendored kokonutui ring arcs (2026-07-20, owner ask),
// CSS-transform only so the swap cannot cost frames anywhere it renders.

interface LoadingStateProps {
  label?: string;
  /** Footprint. "page" = full-viewport branded canvas; "panel"/"inline" pad modestly. */
  size?: "page" | "panel" | "inline";
  className?: string;
}

const WRAP: Record<NonNullable<LoadingStateProps["size"]>, string> = {
  page: "",
  panel: "py-12",
  inline: "py-4",
};

// ring diameter / logo width in px, per size. inline logo=0 → bare spinner.
const RING: Record<NonNullable<LoadingStateProps["size"]>, number> = {
  page: 72,
  panel: 44,
  inline: 20,
};
const LOGO: Record<NonNullable<LoadingStateProps["size"]>, number> = {
  page: 34,
  panel: 20,
  inline: 0,
};

export function LoadingState({
  label = "Loading...",
  size = "panel",
  className = "",
}: LoadingStateProps): ReactElement {
  const ring = RING[size];
  const logo = LOGO[size];
  const inline = size === "inline";

  const body = (
    <div
      className={`flex ${inline ? "flex-row" : "flex-col"} items-center justify-center gap-3 text-sm text-muted-foreground ${WRAP[size]} ${className}`}
      role="status"
      aria-live="polite"
    >
      <span
        className="relative inline-flex items-center justify-center"
        style={{ width: ring, height: ring }}
        aria-hidden="true"
      >
        <RingSpinner />
        {logo > 0 ? (
          <Image
            src="/logos/logoazul.webp"
            alt=""
            width={708}
            height={452}
            className="object-contain"
            style={{ width: logo, height: "auto" }}
          />
        ) : null}
      </span>
      <span>{label}</span>
    </div>
  );

  return size === "page" ? <BoundaryScreen>{body}</BoundaryScreen> : body;
}

