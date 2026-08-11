import type { Metadata } from "next";
import { pageAlternates } from "@/lib/seo-meta";
import QuizClient from "./QuizClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "FiveM Plan Finder Quiz | FiveM Coach",
    description:
      "Answer a few quick questions about your goal, framework, and experience. Get the plan and path that fit where you are today, in about 60 seconds.",
    alternates: pageAlternates(locale, "/quiz"),
  };
}

export default QuizClient;

