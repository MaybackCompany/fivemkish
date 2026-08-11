"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8">
        <h2 className="text-lg font-bold text-foreground font-display">
          Admin panel error
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong loading the admin panel.
        </p>
        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-card transition-opacity hover:opacity-90"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to community
          </Link>
        </div>
      </div>
    </div>
  );
}

