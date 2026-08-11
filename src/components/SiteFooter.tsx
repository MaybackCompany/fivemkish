import Link from "next/link";
import { Lock, CalendarDays } from "lucide-react";
import { FooterMysterySignup } from "@/components/about/MysteryLeadCapture";
import { CalBookButton } from "@/components/CalEmbed";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { PILLARS } from "@/content/learn/registry";
import { COMPANY_LINKS } from "@/lib/marketing-navigation";
import { localizedPath } from "@/lib/member-navigation";
import { getLocale } from "next-intl/server";

interface SocialLink {
  name: string;
  src: string;
  href?: string;
  comingSoon?: boolean;
}

// Discord and YouTube route through /go/* (T1.11) instead of linking out
// directly: the redirect is what records the click and tags the destination
// URL, so footer traffic to our own channels stops being invisible. A bare href
// counts nothing, and the footer is on every page — it is the highest-volume
// outbound link on the site. Instagram stays comingSoon; there is no account.
const SOCIAL_LINKS: SocialLink[] = [
  { name: "Discord", href: "/go/discord", src: "/logos/socials/discord.svg" },
  { name: "YouTube", href: "/go/youtube", src: "/logos/socials/youtube.svg" },
  { name: "Instagram", src: "/logos/socials/instagram.svg", comingSoon: true },
];

const PAYMENT_BADGES = [
  { name: "Stripe", href: "https://stripe.com", src: "/logos/socials/stripe.svg" },
  { name: "PayPal", href: "https://paypal.com", src: "/logos/socials/paypal.svg" },
];

// Short footer labels for the 7 pillar guides (titles are too long here).
const PILLAR_LABEL: Record<string, string> = {
  setup: "Start a server",
  frameworks: "Choose a framework",
  optimization: "Fix lag and errors",
  monetization: "Monetize with Tebex",
  growth: "Get players",
  scripts: "Build your script stack",
  ai: "AI for server owners",
};

// One footer link per cluster (the canonical pillar). Multiple pillars now
// share a cluster (e.g. the script spokes are all cluster "scripts"); without
// this dedupe each rendered the same "Build your script stack" label.
const SEEN_CLUSTERS = new Set<string>();
const LEARN_LINKS: { label: string; href: string }[] = [
  { label: "Learn hub", href: "/learn" },
  { label: "For server owners", href: "/for/server-owners" },
  { label: "For developers", href: "/for/developers" },
  ...PILLARS.filter((p) => {
    if (SEEN_CLUSTERS.has(p.cluster)) return false;
    SEEN_CLUSTERS.add(p.cluster);
    return true;
  }).map((p) => ({
    label: PILLAR_LABEL[p.cluster] ?? p.title,
    href: `/learn/${p.slug}`,
  })),
  { label: "Free school lessons", href: "/school" },
  { label: "Free guides", href: "/resources" },
];

// Money pages (services + pricing). These conversion surfaces were previously
// sitemap-only (zero internal links); the footer is their canonical site-wide
// internal-link source.
const SERVICE_LINKS = [
  { label: "Done-for-you build", href: "/services#packages" },
  { label: "Hire a developer", href: "/hire-fivem-developer" },
  { label: "Custom scripts", href: "/custom-fivem-scripts" },
  { label: "Services & add-ons", href: "/services" },
  { label: "Pricing", href: "/pricing" },
  { label: "Compare", href: "/compare" },
];

const TOOL_LINKS = [
  { label: "7 Deadly Mistakes", href: "/mistakes" },
  { label: "Server Checkup", href: "/checkup" },
  { label: "Plan Finder", href: "/quiz" },
  { label: "Launch Checklist", href: "/launch-checklist" },
  { label: "Server cost calculator", href: "/fivem-server-cost" },
  { label: "All free tools", href: "/tools" },
];

const LEGAL_LINKS = [
  { label: "Terms of Service", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Refund Policy", href: "/refund" },
  { label: "EULA", href: "/eula" },
  { label: "Sitemap", href: "/sitemap.xml" },
];

const COLUMNS: readonly {
  heading: string;
  links: readonly { label: string; href: string }[];
}[] = [
  { heading: "Services", links: SERVICE_LINKS },
  { heading: "Learn", links: LEARN_LINKS },
  { heading: "Free tools", links: TOOL_LINKS },
  { heading: "Company", links: COMPANY_LINKS },
  { heading: "Legal", links: LEGAL_LINKS },
];

/**
 * Shared marketing/public footer.
 *
 * Restyled to match landing-v2 aesthetic: darker `--bg-deep` foundation,
 * Geist sans throughout, calm hover states (color/border-color/transform only),
 * mono-uppercase column headers, ghost-icon socials.
 *
 * `--bg-deep` is provided globally by landing-v2.css when the LandingV2 tree
 * mounts; on standalone pages (legal, blog, etc.) the fallback to
 * `--background` keeps the footer readable.
 */
function footerHref(locale: string, href: string) {
  // XML and other root-level technical files are deliberately not localized.
  if (href === "/sitemap.xml") return href;
  return localizedPath(locale, href);
}

export async function SiteFooter() {
  const locale = await getLocale();

  return (
    <footer className="border-t border-border bg-transparent text-muted-foreground font-sans">
      <div className="mx-auto max-w-[1200px] px-6 py-12 md:py-16">

        {/* Top row, brand mark + socials | newsletter */}
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-10 md:gap-12">
          <div className="flex-1 max-w-md">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                loading="lazy"
                decoding="async"
                src="/logos/logoazul.webp"
                alt="FiveM Coach"
                width={708}
                height={452}
                className="h-14 w-auto max-w-[220px] object-contain"
              />
              <div>
                <div className="text-lg font-semibold leading-tight tracking-[-0.01em] text-foreground">
                  FiveM Coach
                </div>
                <div className="mt-0.5 text-sm text-muted-foreground">
                  by Quasar Store
                </div>
              </div>
            </div>

            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
              Roadmaps, reviews, and hands-on help to get your FiveM server built, launched, and running, backed by the Quasar Store ecosystem.
            </p>

            {/* Social ghost-icon buttons */}
            <div className="mt-6">
              <span className="mb-3 block text-[11px] font-mono uppercase tracking-normal text-muted-foreground">
                Follow
              </span>
              <ul className="flex items-center gap-3">
                {SOCIAL_LINKS.map((social) => (
                  <li key={social.name}>
                    {social.comingSoon ? (
                      <span
                        role="img"
                        aria-label={`${social.name} (coming soon)`}
                        className="inline-flex h-10 w-10 cursor-default items-center justify-center rounded-lg border border-border text-muted-foreground opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          loading="lazy"
                          decoding="async"
                          src={social.src}
                          alt=""
                          width={16}
                          height={16}
                          className="h-4 w-4 opacity-80 invert"
                        />
                      </span>
                    ) : (
                      <Link
                        href={social.href as string}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={social.name}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:border-brand/40 transition-[color,border-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          loading="lazy"
                          decoding="async"
                          src={social.src}
                          alt=""
                          width={16}
                          height={16}
                          className="h-4 w-4 opacity-80 invert"
                        />
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Book a call, owner calendar (opens in a popup) */}
            <div className="mt-6">
              <CalBookButton className="inline-flex items-center gap-2 rounded-lg border border-brand/40 bg-brand-soft px-4 py-2.5 text-[13px] font-semibold text-[var(--orange-text)] transition-colors duration-200 hover:bg-brand/15">
                <CalendarDays className="h-4 w-4" />
                Book a call
              </CalBookButton>
            </div>
          </div>

          {/* Newsletter, kept component, container styles only */}
          <div className="w-full flex-1 max-w-md">
            <FooterMysterySignup />
          </div>
        </div>

        {/* Link columns */}
        <div className="grid grid-cols-1 gap-10 mt-10 sm:grid-cols-2 md:mt-12 md:grid-cols-4 lg:grid-cols-5">
          {COLUMNS.map((column) => (
            <div key={column.heading}>
              <p className="mb-5 text-[11px] font-mono uppercase tracking-normal text-muted-foreground">
                {column.heading}
              </p>
              <ul>
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={footerHref(locale, link.href)}
                      className="block py-2 text-sm text-muted-foreground break-words hover:text-foreground transition-colors duration-200"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar, copyright + trust badges + disclaimer */}
        <div className="mt-10 md:mt-12 pt-6 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              loading="lazy"
              decoding="async"
              src="/logos/quasar-store-mini2.webp"
              alt=""
              width={16}
              height={16}
              className="h-4 w-4 opacity-60"
            />
            <span suppressHydrationWarning>
              © {new Date().getFullYear()} KGA TECH FZ LLC · Built by FiveM operators
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {/* Footer language control. Conventional placement, and the one
                users look for when the header is scrolled away. Self-hides on
                pages with no translations. */}
            <LocaleSwitcher />
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3 w-3 text-brand" strokeWidth={2} />
              Secure Stripe checkout
            </span>
            {PAYMENT_BADGES.map((badge) => (
              <Link
                key={badge.name}
                href={badge.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors duration-200"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  loading="lazy"
                  decoding="async"
                  src={badge.src}
                  alt=""
                  width={14}
                  height={14}
                  className="h-3.5 w-3.5 opacity-75 invert"
                />
                <span>{badge.name}</span>
              </Link>
            ))}
            <span>Not affiliated with Rockstar Games or Cfx.re</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

