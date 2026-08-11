"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { isChunkLoadError, recoverFromChunkError } from "@/lib/chunk-recovery";

// global-error replaces the whole document (fires when the root layout itself
// throws), so it cannot rely on app CSS — every style here is inline. Always
// dark since the theme class isn't available at this level.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    recoverFromChunkError(error);
  }, [error]);

  const shell = (children: ReactNode) => (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#000", color: "#fafafa" }}>
        <div
          style={{
            position: "relative",
            display: "grid",
            placeItems: "center",
            minHeight: "100dvh",
            padding: "1.5rem",
            overflow: "hidden",
          }}
        >
          <div
            aria-hidden
            style={{
              position: "absolute",
              left: "50%",
              top: "42%",
              width: "70vw",
              maxWidth: "48rem",
              height: "42vh",
              transform: "translate(-50%, -50%)",
              borderRadius: "9999px",
              background: "rgba(0,145,255,0.15)",
              filter: "blur(120px)",
              pointerEvents: "none",
            }}
          />
          <div style={{ position: "relative", textAlign: "center", maxWidth: "28rem" }}>{children}</div>
        </div>
      </body>
    </html>
  );

  if (typeof window !== "undefined" && isChunkLoadError(error)) {
    return shell(
      <p style={{ fontSize: "0.875rem", color: "#9aa0aa" }}>Updating to the latest version...</p>,
    );
  }

  return shell(
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logos/logoazul.webp"
        alt=""
        width={80}
        height={51}
        style={{ display: "block", margin: "0 auto 1.25rem", height: "2.25rem", width: "auto", objectFit: "contain" }}
      />
      <h2 style={{ fontSize: "1.5rem", fontWeight: 700, margin: "0 0 0.5rem" }}>Something went wrong</h2>
      <p style={{ fontSize: "0.875rem", color: "#9aa0aa", margin: "0 0 1.5rem" }}>
        This page hit an unexpected error. Try again, or head back home.
      </p>
      <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
        <button
          onClick={reset}
          style={{
            padding: "0.625rem 1.25rem",
            borderRadius: "0.5rem",
            background: "#0091FF",
            color: "#fff",
            fontWeight: 600,
            border: "none",
            cursor: "pointer",
          }}
        >
          Try again
        </button>
        <a
          href="/"
          style={{
            padding: "0.625rem 1.25rem",
            borderRadius: "0.5rem",
            background: "transparent",
            color: "#fafafa",
            fontWeight: 600,
            border: "1px solid #2a2a2a",
            textDecoration: "none",
          }}
        >
          Go home
        </a>
      </div>
    </>,
  );
}

