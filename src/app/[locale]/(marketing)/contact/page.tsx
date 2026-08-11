import type { Metadata } from "next";
import { DiscordIcon } from "@/components/icons/DiscordIcon";
import Link from "next/link";
import { Mail, Clock, FileText } from "lucide-react";
import { pageAlternates } from "@/lib/seo-meta";
import { localizedPath } from "@/lib/member-navigation";
import { DISCORD_INVITE_URL } from "@/lib/brand";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Contact & Support | FiveM Coach",
    description: "Get help from FiveM Coach. Email support, Discord community, and self-service resources for FiveM server owners and developers.",
    alternates: pageAlternates(locale, "/contact"),
  };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <div className="min-h-screen">

      <main id="main-content" className="mx-auto max-w-3xl px-4 md:px-8">
        {/* Hero */}
        <section className="py-16 md:py-24 text-center">
          <h1 className="text-3xl md:text-4xl font-semibold font-display leading-[1.15] text-foreground">
            How can we help?
          </h1>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed max-w-xl mx-auto">
            Whether you&rsquo;re a member or considering joining, we&rsquo;re here to help.
          </p>
        </section>

        {/* Contact options */}
        <section className="pb-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <Mail className="h-5 w-5 text-accent mb-3" strokeWidth={1.5} />
              <h2 className="text-sm font-semibold font-display text-foreground">Email Support</h2>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">For billing, account, or general questions.</p>
              <a href="mailto:hello@quasaruniversity.com" className="mt-3 inline-block text-sm font-medium text-accent hover:text-accent-hover transition-colors">
                hello@quasaruniversity.com
              </a>
              <div className="mt-2 flex items-center gap-1.5">
                <Clock className="h-3 w-3 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground">Response within 24 hours</span>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <DiscordIcon className="h-5 w-5 text-info mb-3" />
              <h2 className="text-sm font-semibold font-display text-foreground">Discord Community</h2>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">Get help from 31,000+ members and our team.</p>
              <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-medium text-accent hover:text-accent-hover transition-colors">
                Join Discord
              </a>
              <div className="mt-2 flex items-center gap-1.5">
                <Clock className="h-3 w-3 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground">Community support 24/7</span>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <FileText className="h-5 w-5 text-success mb-3" strokeWidth={1.5} />
              <h2 className="text-sm font-semibold font-display text-foreground">Refund & Billing</h2>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">Questions about your subscription, billing, or the Ship It Guarantee.</p>
              <Link href={localizedPath(locale, "/refund")} className="mt-3 inline-block text-sm font-medium text-accent hover:text-accent-hover transition-colors">
                View refund policy
              </Link>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <Mail className="h-5 w-5 text-destructive mb-3" strokeWidth={1.5} />
              <h2 className="text-sm font-semibold font-display text-foreground">Enterprise & Partnerships</h2>
              <p className="mt-1 text-xs text-muted-foreground leading-relaxed">Custom development, white-label, or partnership inquiries.</p>
              <Link href={localizedPath(locale, "/apply")} className="mt-3 inline-block text-sm font-medium text-accent hover:text-accent-hover transition-colors">
                Talk to us about Enterprise
              </Link>
            </div>
          </div>
        </section>

        {/* Company info */}
        <section className="pb-20">
          <div className="rounded-xl border border-border bg-secondary/50 p-5 text-center">
            <p className="text-xs text-muted-foreground">
              FiveM Coach is operated by <span className="font-medium text-foreground">KGA TECH FZ LLC</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              <Link href={localizedPath(locale, "/terms")} className="underline underline-offset-2 hover:text-foreground transition-colors">Terms</Link>
              {" · "}
              <Link href={localizedPath(locale, "/privacy")} className="underline underline-offset-2 hover:text-foreground transition-colors">Privacy</Link>
              {" · "}
              <Link href={localizedPath(locale, "/refund")} className="underline underline-offset-2 hover:text-foreground transition-colors">Refund Policy</Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

