// Scoped token + app-shell styles for the redesigned classroom. All rules are
// scoped under .lv2-root / .cls-*, so the legacy classroom is unaffected.
import "./classroom.css";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Videos | FiveM Coach",
};

export default function ClassroomLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

