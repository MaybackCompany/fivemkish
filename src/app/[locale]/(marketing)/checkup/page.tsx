import type { Metadata } from "next";
import { localizedPath } from "@/lib/member-navigation";
import { ServerCheckup } from "@/components/checkup/ServerCheckup";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates } from "@/lib/seo-meta";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Free FiveM Server Checkup: Score Your Stack | FiveM Coach",
    description:
      "Run a free Server Checkup. We scan your FiveM stack, score it, name your top risks, and show the single biggest thing holding your server back.",
    alternates: pageAlternates(locale, "/checkup"),
    openGraph: {
      title: "Free FiveM Server Checkup",
      description:
        "Scan your FiveM stack, score it, and see the single biggest thing holding your server back.",
      images: defaultOgImages("Free FiveM Server Checkup"),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

const WHAT_IT_DOES: { title: string; body: string }[] = [
  { title: "Compatibility score", body: "A 0 to 100 read on how well your current stack fits together." },
  { title: "Top 3 stack risks", body: "The conflicts and gaps most likely to break or stall your server." },
  { title: "Money-waste warnings", body: "Where you are paying for scripts that fight each other or sit unused." },
  { title: "Your next best step", body: "A clear, prescribed action and the plan that fits where you are today." },
];

export default async function CheckupPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const checkoutBase = localizedPath(locale, "/checkout");

  return (
    <>
      <main id="main-content" className="max-w-2xl mx-auto px-5 py-16">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          Server Checkup
        </span>

        <h1 className="mt-5 text-4xl font-semibold font-display leading-[1.1] tracking-tight">
          Find your server&apos;s biggest blocker. Free.
        </h1>
        <p className="mt-4 text-base text-muted-foreground leading-relaxed max-w-xl">
          Answer 6 quick questions. We score your stack, name your top risks, and show the one plan
          that fits where you are. No guessing from random tutorials.
        </p>

        <div className="mt-8">
          <ServerCheckup checkoutBase={checkoutBase} />
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          {WHAT_IT_DOES.map((item) => (
            <div key={item.title} className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-semibold font-display">{item.title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-6 text-xs text-muted-foreground">
          Clarity guarantee: if the Checkup does not name your top risks and your next step, we rerun
          it or credit it toward Builder or Elite.
        </p>
      </main>
    </>
  );
}

