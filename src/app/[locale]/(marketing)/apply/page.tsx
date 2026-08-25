import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates, publicPageRobots } from "@/lib/seo-meta";
import ApplyClient from "./ApplyClient";
import { OperationalPageShell } from "../_operational/OperationalPageShell";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Apply for Enterprise Build Help | FiveM Coach",
    description:
      "Share your FiveM project scope, budget and intended start date to find the right Enterprise next step.",
    alternates: pageAlternates(locale, "/apply"),
    robots: publicPageRobots(locale, "/apply"),
    openGraph: {
      title: "Apply for Enterprise FiveM Build Help",
      description: "Share your FiveM project scope, budget and intended start date to find the right Enterprise next step.",
      images: defaultOgImages("Apply for Enterprise FiveM Build Help"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default function ApplyPage() {
  return (
    <OperationalPageShell>
      <ApplyClient />
    </OperationalPageShell>
  );
}
