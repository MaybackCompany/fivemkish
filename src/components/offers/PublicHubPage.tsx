import Link from "next/link";
import {
  Activity,
  Bot,
  Code2,
  GraduationCap,
  Headphones,
  ServerCog,
  ShoppingBag,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "@/components/icons";
import { localizedPath } from "@/lib/member-navigation";
import type { PublicHubIcon, PublicHubPageConfig, PublicHubVisual } from "@/lib/public-hubs";
import styles from "./OfferPage.module.css";

const HUB_ICONS: Record<PublicHubIcon, LucideIcon> = {
  activity: Activity,
  bot: Bot,
  code: Code2,
  graduation: GraduationCap,
  headphones: Headphones,
  server: ServerCog,
  "shopping-bag": ShoppingBag,
  users: UsersRound,
  wrench: Wrench,
};

function HubCardVisual({ visual, Icon }: { visual: PublicHubVisual; Icon: LucideIcon }) {
  return (
    <div className={styles.cardVisual} data-visual={visual} aria-hidden="true">
      <span className={styles.visualGrid} />
      <span className={styles.visualCore}>
        <Icon />
      </span>
      <span className={styles.visualLine} />
      <span className={styles.visualNode} data-node="one" />
      <span className={styles.visualNode} data-node="two" />
      <span className={styles.visualNode} data-node="three" />
      <span className={styles.visualPanel} data-panel="one" />
      <span className={styles.visualPanel} data-panel="two" />
      <span className={styles.visualPanel} data-panel="three" />
    </div>
  );
}

export function PublicHubPage({ config, locale }: { config: PublicHubPageConfig; locale: string }) {
  return (
    <main id="main-content" className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.wrap}>
          <p className={styles.eyebrow}>{config.eyebrow}</p>
          <h1 className={styles.title}>
            {config.title}<br />
            <span className={styles.highlight}>{config.highlightedTitle}</span>
          </h1>
          <p className={styles.lede}>{config.description}</p>
          <div className={`${styles.answer} ${styles.narrow}`} data-answer-first>
            <strong>In short: </strong>{config.answer}
          </div>
        </div>
      </section>

      {config.sections.map((section, sectionIndex) => (
        <section
          key={section.eyebrow}
          className={`${styles.section} ${sectionIndex % 2 === 0 ? styles.sectionSoft : ""}`}
          aria-labelledby={`${config.id}-section-${sectionIndex}`}
        >
          <div className={styles.wrap}>
            <div className={styles.sectionHeading}>
              <p className={styles.eyebrow}>{section.eyebrow}</p>
              <h2 id={`${config.id}-section-${sectionIndex}`}>{section.title}</h2>
              <p>{section.description}</p>
            </div>
            <div
              className={`${styles.cardsGrid} ${
                section.layout ? styles[`cardsGrid_${section.layout.replace("-", "_")}`] : ""
              }`}
              data-layout={section.layout ?? "default"}
            >
              {section.cards.map((card, cardIndex) => {
                const Icon = card.icon ? HUB_ICONS[card.icon] : null;
                return (
                  <Link
                    className={styles.infoCardLink}
                    href={localizedPath(locale, card.href)}
                    key={card.href}
                    data-marketing-event="content_cta_click"
                    data-event-destination={card.href}
                    data-event-placement="hub-card"
                    data-event-source={`hub-${config.id}`}
                    data-event-hub={`/${config.id}`}
                  >
                    <article className={`${styles.infoCard} ${card.visual ? styles.infoCardVisual : ""}`}>
                      {card.visual && Icon ? <HubCardVisual visual={card.visual} Icon={Icon} /> : null}
                      <div className={styles.infoCardBody}>
                        <div className={styles.infoCardHeading}>
                          {Icon ? <span className={styles.cardIcon} aria-hidden="true"><Icon /></span> : null}
                          <div>
                            {card.meta ? <p className={styles.cardMeta}>{card.meta}</p> : null}
                            <h3>{card.title}</h3>
                          </div>
                        </div>
                        <p>{card.description}</p>
                        <span className={styles.cardLink}>
                          <span aria-hidden="true" className={styles.cardIndex}>{String(cardIndex + 1).padStart(2, "0")}</span>
                          {card.linkLabel}
                        </span>
                      </div>
                    </article>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      ))}

      <section className={styles.section}>
        <div className={`${styles.narrow} ${styles.closing}`}>
          <p className={styles.eyebrow}>YOUR NEXT STEP</p>
          <h2>{config.finalTitle}</h2>
          <p>{config.finalDescription}</p>
          <Link
            href={localizedPath(locale, config.finalHref)}
            className={styles.primaryButton}
            data-marketing-event="content_cta_click"
            data-event-destination={config.finalHref}
            data-event-placement="hub-closing"
            data-event-source={`hub-${config.id}`}
            data-event-hub={`/${config.id}`}
          >
            {config.finalLabel}
          </Link>
        </div>
      </section>
    </main>
  );
}
