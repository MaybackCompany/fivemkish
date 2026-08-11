import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Navbar } from "@/components/Navbar";
import { TestimonialForm } from "@/components/TestimonialForm";
import { localizedPath } from "@/lib/member-navigation";
import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Share Your Win | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default async function ShareYourWinPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(localizedPath(locale, "/login?next=/share-your-win"));
  }

  const existing = await db.testimonial.findFirst({
    where: { userId: session.user.id },
    select: { id: true, biggestWin: true, approved: true },
  });

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="mx-auto max-w-2xl px-4 py-12 md:py-16">
        <Link
          href={localizedPath(locale, "/dashboard")}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-md"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to dashboard
        </Link>

        <header className="mt-6 mb-8">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Share your win
          </span>
          <h1 className="mt-1.5 font-display text-[34px] font-semibold leading-tight tracking-[-0.025em] text-foreground">
            Your story pulls the next member off the fence
          </h1>
          <p className="mt-2.5 max-w-[56ch] text-pretty text-[15px] text-muted-foreground">
            Two sentences. What were you stuck on, and what changed after joining?
            Every testimonial we publish converts 3-5 new members.
          </p>
        </header>

        {existing ? (
          <section className="rounded-xl border border-border bg-card p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-semibold text-foreground">
                  You've already shared your win.
                </p>
                <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                  {existing.approved
                    ? "It's live on the site. Thanks for showing up for the community."
                    : "It's in review. We'll publish it once the team has a look."}
                </p>
                <blockquote className="mt-4 rounded-lg bg-secondary px-4 py-3 text-sm italic text-foreground">
                  &ldquo;{existing.biggestWin}&rdquo;
                </blockquote>
              </div>
            </div>
          </section>
        ) : (
          <>
            <section className="mb-6 rounded-xl border border-accent/30 bg-accent/5 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-accent">
                What you get
              </p>
              <p className="mt-2 text-sm text-foreground leading-relaxed">
                Submit today and we'll credit your next monthly renewal. One month free.
                Featured on the site only with your consent.
              </p>
            </section>

            <TestimonialForm />

            <p className="mt-6 text-center text-xs text-muted-foreground">
              Reviewed by the QU team within 48 hours. Credit applied automatically.
            </p>
          </>
        )}
      </main>
    </div>
  );
}

