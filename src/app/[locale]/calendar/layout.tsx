import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Calendar | FiveM Coach",
  description:
    "Upcoming events, sessions, and community calls at FiveM Coach.",
};

export default function CalendarLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

