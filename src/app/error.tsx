"use client";

import { useEffect } from "react";
import { isChunkLoadError, recoverFromChunkError } from "@/lib/chunk-recovery";
import { BoundaryScreen } from "@/components/ui/BoundaryScreen";
import { RouteRecoveryScreen } from "@/components/ui/RouteRecoveryScreen";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Stale-chunk error after a deploy: reload once to pick up the new build.
    if (recoverFromChunkError(error)) return;
    if (process.env.NODE_ENV !== "production") {
      console.error("Unhandled error digest:", error.digest ?? "none");
    }
  }, [error]);

  // While the reload is in flight, don't flash the generic error card.
  if (typeof window !== "undefined" && isChunkLoadError(error)) {
    return (
      <BoundaryScreen>
        <p className="text-center text-sm text-muted-foreground">
          Updating to the latest version...
        </p>
      </BoundaryScreen>
    );
  }

  return <RouteRecoveryScreen kind="error" onRetry={reset} />;
}
