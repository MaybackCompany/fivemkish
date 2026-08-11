"use client";

import { useEffect } from "react";
import Image from "next/image";
import { isChunkLoadError, recoverFromChunkError } from "@/lib/chunk-recovery";
import { BoundaryScreen } from "@/components/ui/BoundaryScreen";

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
    console.error("Unhandled error:", error);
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

  return (
    <BoundaryScreen>
      <div className="mx-auto flex max-w-md flex-col items-center text-center">
        <Image
          src="/logos/logoazul.webp"
          alt=""
          width={708}
          height={452}
          priority
          className="mb-6 h-9 w-auto object-contain"
        />
        <h2 className="font-display text-2xl font-bold text-foreground">
          Something went wrong
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          This page hit an unexpected error. Try again, or head back home.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={reset}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90"
          >
            Try again
          </button>
          <a
            href="/"
            className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Go home
          </a>
        </div>
      </div>
    </BoundaryScreen>
  );
}

