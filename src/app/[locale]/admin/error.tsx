"use client";

import { RouteRecoveryScreen } from "@/components/ui/RouteRecoveryScreen";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteRecoveryScreen kind="error" embedded onRetry={reset} secondaryHref="/" secondaryLabel="Back to community" />;
}
