"use client";

import { useEffect } from "react";
import { isChunkLoadError, recoverFromChunkError } from "@/lib/chunk-recovery";
import { RouteRecoveryScreen } from "@/components/ui/RouteRecoveryScreen";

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

  if (typeof window !== "undefined" && isChunkLoadError(error)) {
    return (
      <html lang="en">
        <body style={{ margin: 0, background: "#fff", color: "#0c0a09", fontFamily: "system-ui, sans-serif" }}>
          <p style={{ display: "grid", minHeight: "100dvh", margin: 0, placeItems: "center", fontSize: "0.875rem" }}>
            Updating to the latest version...
          </p>
        </body>
      </html>
    );
  }

  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <RouteRecoveryScreen kind="error" onRetry={reset} />
      </body>
    </html>
  );
}
