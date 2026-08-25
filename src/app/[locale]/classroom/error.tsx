"use client";

import { useLocale } from "next-intl";
import { localizedPath } from "@/lib/member-navigation";
import { RouteRecoveryScreen } from "@/components/ui/RouteRecoveryScreen";
import { ClassroomForgeShell } from "@/components/classroom-forge/ClassroomForgeShell";

export default function ClassroomError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useLocale();

  return (
    <ClassroomForgeShell>
      <RouteRecoveryScreen
        kind="error"
        embedded
        onRetry={reset}
        secondaryHref={localizedPath(locale, "/classroom")}
        secondaryLabel="Back to courses"
      />
    </ClassroomForgeShell>
  );
}
