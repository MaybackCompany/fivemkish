import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates } from "@/lib/seo-meta";
import ApplyClient from "./ApplyClient";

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
      "Tell us about your FiveM project, timeline, and budget. Kishi reviews every application personally and replies within 48 hours.",
    alternates: pageAlternates(locale, "/apply"),
    openGraph: {
      title: "Apply for Enterprise FiveM Build Help",
      description: "Tell us about your FiveM project. Kishi reviews every application personally and replies within 48 hours.",
      images: defaultOgImages("Apply for Enterprise FiveM Build Help"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default ApplyClient;

