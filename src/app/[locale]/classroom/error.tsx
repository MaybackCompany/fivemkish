"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { localizedPath } from "@/lib/member-navigation";

export default function ClassroomError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useLocale();

  useEffect(() => {
    console.error("Classroom error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8">
        <h2 className="text-lg font-bold text-foreground font-display">
          Failed to load classroom
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          We couldn&apos;t load the course content. Please try again.
        </p>
        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-card transition-opacity hover:opacity-90"
          >
            Try again
          </button>
          <Link
            href={localizedPath(locale, "/classroom")}
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to courses
          </Link>
        </div>
      </div>
    </div>
  );
}

