"use client";

import { SessionProvider } from "next-auth/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // The server-side admin layout already authorizes this subtree. Avoid a
  // second live session request in the sample-only preview document.
  if (isNorthStarPreviewPath(pathname)) return children;

  return (
    <SessionProvider refetchOnWindowFocus={false}>
      {children}
    </SessionProvider>
  );
}

