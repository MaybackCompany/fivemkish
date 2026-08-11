import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Choose Your Path | FiveM Coach",
};

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

