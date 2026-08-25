import Image from "next/image";
import Link from "next/link";
import { Lock, Radio } from "@/components/icons";
import { getLocale, getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";
import { localizedPath } from "@/lib/member-navigation";
import { PUBLIC_FOOTER_NAVIGATION } from "@/lib/marketing-navigation";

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

export async function LandingV3Footer() {
  const locale = await getLocale();
  const t = await getTranslations("siteFooter");
  const columns = PUBLIC_FOOTER_NAVIGATION;

  return (
    <footer className="lv3-footer">
      <div className="wrap">
        <div className="lv3-footer__grid">
          <div className="lv3-footer__brand">
            <Link href={localizedPath(locale, "/")} className="lv3-footer__logo" aria-label="FiveMCoach">
              <FiveMCoachLogo variant="horizontal" />
            </Link>
            <p>{t("description")}</p>
            <small>Built for FiveM server owners, developers and creators.</small>
            <ul className="lv3-footer__socials">
              {SOCIAL_LINKS.map((social) => (
                <li key={social.name}>
                  <Link href={social.href} prefetch={false} target="_blank" rel="noopener noreferrer" aria-label={social.name}>
                    <Image src={social.src} alt="" width={18} height={18} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <nav className="lv3-footer__nav" aria-label="FiveMCoach">
            {columns.map((column) => (
              <div key={column.heading}>
                <h2>{column.heading}</h2>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <Link href={footerHref(locale, link.href)}>{link.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="lv3-footer__divider" aria-hidden="true" />

        <div className="lv3-footer__bottom">
          <span suppressHydrationWarning>© {new Date().getFullYear()} KGA TECH FZ LLC · {t("copyright")}</span>
          <div className="lv3-footer__utilities">
            <LocaleSwitcher />
            <span><Lock aria-hidden="true" />{t("secure")}</span>
            {PAYMENT_BADGES.map((badge) => (
              <Link key={badge.name} href={badge.href} target="_blank" rel="noopener noreferrer">
                <Image src={badge.src} alt="" width={14} height={14} />{badge.name}
              </Link>
            ))}
            <span className="lv3-footer__status"><Radio aria-hidden="true" />{t("disclaimer")}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
