import Link from "next/link";
import Image from "next/image";
import { Lock } from "@/components/icons";
import { getLocale, getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { localizedPath } from "@/lib/member-navigation";
import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";

const SOCIAL_LINKS = [
  { name: "Discord", href: "/go/discord", src: "/logos/socials/discord.svg" },
  { name: "YouTube", href: "/go/youtube", src: "/logos/socials/youtube.svg" },
] as const;

const PAYMENT_BADGES = [
  { name: "Stripe", href: "https://stripe.com", src: "/logos/socials/stripe.svg" },
  { name: "PayPal", href: "https://paypal.com", src: "/logos/socials/paypal.svg" },
] as const;

function footerHref(locale: string, href: string) {
  if (href === "/sitemap.xml") return href;
  return localizedPath(locale, href);
}

export async function SiteFooter() {
  const locale = await getLocale();
  const t = await getTranslations("siteFooter");
  const offerLinks = [
    { label: "Compare plans", href: "/plans" },
    { label: t("offers.membership"), href: "/plans/membership" },
    { label: t("offers.vip"), href: "/plans/vip" },
    { label: t("offers.enterprise"), href: "/plans/enterprise" },
  ];
  const columns = [
    { heading: t("columns.offers"), links: offerLinks },
    { heading: t("columns.learn"), links: [
      { label: "Product", href: "/product" },
      { label: "Solutions", href: "/solutions" },
      { label: t("links.serverOwners"), href: "/for/server-owners" },
      { label: t("links.developers"), href: "/for/developers" },
      { label: "Tebex sellers", href: "/for/tebex-sellers" },
      { label: "Existing servers", href: "/for/existing-servers" },
      { label: "FiveM mistakes", href: "/mistakes" },
      { label: t("links.blog"), href: "/blog" },
    ] },
    { heading: t("columns.company"), links: [
      { label: "About", href: "/about" },
      { label: "Authors", href: "/authors" },
      { label: "Founder", href: "/authors/kishi" },
      { label: "Partners", href: "/partners" },
      { label: "Careers", href: "/careers" },
      { label: "Community", href: "/socials" },
      { label: "Enterprise application", href: "/apply?offer=enterprise" },
      { label: "Member sign in", href: "/sign-in" },
    ] },
    { heading: t("columns.legal"), links: [
      { label: t("links.terms"), href: "/terms" },
      { label: t("links.privacy"), href: "/privacy" },
      { label: t("links.refund"), href: "/refund" },
      { label: t("links.eula"), href: "/eula" },
      { label: t("links.sitemap"), href: "/sitemap.xml" },
    ] },
  ];

  return (
    <footer className="border-t border-border bg-transparent font-sans text-muted-foreground">
      <div className="mx-auto max-w-[1200px] px-6 py-12 md:py-16">
        <div className="grid gap-12 lg:grid-cols-[minmax(260px,1.3fr)_minmax(0,2fr)]">
          <div className="max-w-sm">
            <div className="flex flex-col items-start gap-2">
              <FiveMCoachLogo className="h-12" variant="horizontal" />
              <span className="text-xs text-muted-foreground">{t("authority")}</span>
            </div>
            <p className="mt-5 text-[15px] leading-relaxed">{t("description")}</p>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{t("quasarNote")}</p>
            <ul className="mt-6 flex items-center gap-3">
              {SOCIAL_LINKS.map((social) => <li key={social.name}><Link href={social.href} prefetch={false} target="_blank" rel="noopener noreferrer" aria-label={social.name} className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border transition-[color,border-color] duration-200 hover:border-brand/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Image src={social.src} alt="" width={18} height={18} className="h-[18px] w-[18px] opacity-80 invert" /></Link></li>)}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-9 sm:grid-cols-4">
            {columns.map((column) => <div key={column.heading}><p className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em]">{column.heading}</p><ul>{column.links.map((link) => <li key={link.label}><Link href={footerHref(locale, link.href)} className="block py-2 text-sm transition-colors duration-200 hover:text-foreground">{link.label}</Link></li>)}</ul></div>)}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-border pt-6 text-xs md:mt-12 sm:flex-row sm:items-center sm:justify-between">
          <span suppressHydrationWarning>© {new Date().getFullYear()} KGA TECH FZ LLC · {t("copyright")}</span>
          <div className="flex flex-wrap items-center gap-4">
            <LocaleSwitcher />
            <span className="inline-flex items-center gap-1.5"><Lock className="h-3 w-3 text-brand" strokeWidth={2} />{t("secure")}</span>
            {PAYMENT_BADGES.map((badge) => <Link key={badge.name} href={badge.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 transition-colors duration-200 hover:text-foreground"><Image src={badge.src} alt="" width={14} height={14} className="h-3.5 w-3.5 opacity-75 invert" />{badge.name}</Link>)}
            <span>{t("disclaimer")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
