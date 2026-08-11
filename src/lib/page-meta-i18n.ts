// Localized <title> + meta description for pages whose BODY is already translated
// (registered in LOCALIZED_PATHS) but whose <title>/description were still
// hardcoded English in generateMetadata: the home page, /for/server-owners, and
// /for/developers. (hire-fivem-developer + custom-fivem-scripts already localize
// their metadata via their own per-page copy.ts, so they are not here.)
//
// Kept in ONE file outside the next-intl message JSONs on purpose — so this does
// not collide with the active i18n message-file workspace; the i18n owner can
// fold these into message namespaces later. es/fr strings match the pilot's
// machine-translated bodies (informal tú/tu register); native review recommended
// before heavy promotion, same as the rest of the MT pilot.

import { normalizeLocale } from "@/lib/seo-meta";

export interface LocalizedMeta {
  title: string;
  description: string;
  /** Shorter Open Graph / social description (falls back to `description`). */
  ogDescription: string;
}

const PAGE_META: Record<string, Partial<Record<string, LocalizedMeta>>> = {
  "/": {
    en: {
      title: "FiveM Coach | Get Your FiveM Server Live and Stable",
      description:
        "Build, fix, or launch your FiveM server with a clear plan, tested delivery, and the level of help you need. Start with the free Server Checkup.",
      ogDescription:
        "Build, fix, or launch your FiveM server with a clear plan and the level of help you need. Start with the free Server Checkup.",
    },
    es: {
      title: "FiveM Coach | Pon tu servidor FiveM en línea y estable",
      description:
        "Crea, corrige o lanza tu servidor FiveM con un plan claro, entregas probadas y el nivel de ayuda que necesitas. Empieza con el Server Checkup gratuito.",
      ogDescription:
        "Crea, corrige o lanza tu servidor FiveM con un plan claro y el nivel de ayuda que necesitas. Empieza con el Server Checkup gratuito.",
    },
    fr: {
      title: "FiveM Coach | Mets ton serveur FiveM en ligne et stable",
      description:
        "Crée, corrige ou lance ton serveur FiveM avec un plan clair, des livrables testés et le niveau d'aide dont tu as besoin. Commence par le Server Checkup gratuit.",
      ogDescription:
        "Crée, corrige ou lance ton serveur FiveM avec un plan clair et le niveau d'aide dont tu as besoin. Commence par le Server Checkup gratuit.",
    },
  },
  "/for/server-owners": {
    en: {
      title: "For FiveM Server Owners | FiveM Coach",
      description:
        "A structured path for FiveM server owners: diagnose the stack, choose who does the work, and get tested delivery for an agreed scope.",
      ogDescription: "Diagnose your FiveM stack, choose who does the work, and follow a written plan.",
    },
    es: {
      title: "Para dueños de servidores FiveM | FiveM Coach",
      description:
        "Una ruta estructurada para dueños de servidores FiveM: diagnostica el stack, elige quién hace el trabajo y recibe una entrega probada para el alcance acordado.",
      ogDescription: "Diagnostica tu stack de FiveM, elige quién hace el trabajo y sigue un plan escrito.",
    },
    fr: {
      title: "Pour les propriétaires de serveurs FiveM | FiveM Coach",
      description:
        "Un parcours structuré pour les propriétaires de serveurs FiveM : diagnostiquer la stack, choisir qui fait le travail et recevoir un livrable testé selon le périmètre convenu.",
      ogDescription: "Diagnostiquez votre stack FiveM, choisissez qui fait le travail et suivez un plan écrit.",
    },
  },
  "/for/developers": {
    en: {
      title: "For FiveM Developers | FiveM Coach",
      description:
        "The system behind 60,000+ scripts sold, now available as structured training with expert code review. Build scripts buyers want. Ship faster. List on Tebex with confidence.",
      ogDescription: "Build scripts buyers want. Ship faster. List on Tebex with confidence.",
    },
    es: {
      title: "Para desarrolladores de FiveM | FiveM Coach",
      description:
        "El sistema detrás de más de 60.000 scripts vendidos, ahora como formación estructurada con revisión de código por expertos. Crea scripts que los compradores quieren. Publica más rápido. Sube a Tebex con confianza.",
      ogDescription: "Crea scripts que los compradores quieren. Publica más rápido. Sube a Tebex con confianza.",
    },
    fr: {
      title: "Pour les développeurs FiveM | FiveM Coach",
      description:
        "Le système derrière plus de 60 000 scripts vendus, désormais en formation structurée avec revue de code par des experts. Crée des scripts que les acheteurs veulent. Livre plus vite. Publie sur Tebex en toute confiance.",
      ogDescription: "Crée des scripts que les acheteurs veulent. Livre plus vite. Publie sur Tebex en toute confiance.",
    },
  },
  "/pricing": {
    en: {
      title: "Pricing: Memberships and EUR 590-2,990 Server Builds | FiveM Coach",
      description:
        "Compare membership tiers, live operator access, and done-for-you server builds from EUR 590 to EUR 2,990. See exactly what each plan includes before you pay.",
      ogDescription: "Membership, live operator access, or done-for-you builds. Pick your path.",
    },
    es: {
      title: "Precios: membresía y planes hechos para ti | FiveM Coach",
      description:
        "Elige tu objetivo y cuánta ayuda quieres: membresía autoguiada, acceso en vivo a los operadores o ejecución hecha para ti por Quasar.",
      ogDescription: "Membresía, acceso en vivo a los operadores o builds hechos para ti. Elige tu camino.",
    },
    fr: {
      title: "Tarifs : abonnement et offres clé en main | FiveM Coach",
      description:
        "Choisis ton objectif et le niveau d'aide voulu : abonnement en autonomie, accès en direct aux opérateurs, ou exécution clé en main par Quasar.",
      ogDescription: "Abonnement, accès en direct aux opérateurs, ou builds clé en main. Choisis ta voie.",
    },
  },
};

/** Localized title/description for a translated page; falls back to English. */
export function pageMeta(path: string, locale: string): LocalizedMeta {
  const byLocale = PAGE_META[path] ?? {};
  const loc = normalizeLocale(locale);
  return byLocale[loc] ?? byLocale.en!;
}

