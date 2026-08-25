// Localized <title> + meta description for pages whose BODY is already translated
// (registered in LOCALIZED_PATHS) but whose <title>/description were still
// hardcoded English in generateMetadata: the home page and the two audience
// offer pages. Retired acquisition routes are deliberately absent.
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
      title: "FiveMCoach | Learn FiveM, Build Servers & Get Expert Help",
      description:
        "Learn FiveM development, build or improve your server, get AI answers to routine questions, and use private advisory or scoped implementation when needed.",
      ogDescription:
        "Learn FiveM, get AI answers to routine questions, and add private guidance or scoped implementation when needed.",
    },
    es: {
      title: "FiveMCoach | Aprende FiveM, crea servidores y recibe ayuda",
      description:
        "Aprende FiveM, crea o mejora tu servidor, obtén respuestas de IA para dudas rutinarias y usa asesoría privada o implementación cuando la necesites.",
      ogDescription:
        "Aprende FiveM, obtén respuestas de IA y añade asesoría privada o implementación cuando la necesites.",
    },
    fr: {
      title: "FiveMCoach | Apprenez FiveM, créez et obtenez de l’aide",
      description:
        "Apprenez FiveM, créez ou améliorez votre serveur, obtenez des réponses IA aux questions courantes et choisissez un accompagnement privé ou ciblé.",
      ogDescription:
        "Apprenez FiveM, obtenez des réponses IA et ajoutez un accompagnement privé ou une mise en œuvre ciblée.",
    },
    de: {
      title: "FiveMCoach | FiveM lernen, Server bauen und Hilfe erhalten",
      description:
        "Lerne FiveM-Entwicklung, baue oder verbessere deinen Server, erhalte KI-Antworten auf Routinefragen und nutze private Beratung oder gezielte Umsetzung.",
      ogDescription:
        "Lerne FiveM, erhalte KI-Antworten und nutze bei Bedarf private Beratung oder gezielte Umsetzung.",
    },
    "pt-BR": {
      title: "FiveMCoach | Aprenda FiveM, crie servidores e receba ajuda",
      description:
        "Aprenda FiveM, crie ou melhore seu servidor, obtenha respostas de IA para dúvidas comuns e use orientação privada ou implementação sob escopo.",
      ogDescription:
        "Aprenda FiveM, obtenha respostas de IA e use orientação privada ou implementação sob escopo quando precisar.",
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
        "Learn FiveM development, improve debugging and delivery, and package resources with clearer documentation, compatibility, and support boundaries.",
      ogDescription: "Build, debug, document, and package better FiveM resources.",
    },
    es: {
      title: "Para desarrolladores de FiveM | FiveM Coach",
      description:
        "Aprende desarrollo de FiveM, mejora la depuración y la entrega, y prepara recursos con documentación, compatibilidad y límites de soporte más claros.",
      ogDescription: "Crea, depura, documenta y prepara mejores recursos de FiveM.",
    },
    fr: {
      title: "Pour les développeurs FiveM | FiveM Coach",
      description:
        "Apprenez le développement FiveM, améliorez le débogage et la livraison, et préparez des ressources avec une documentation, une compatibilité et des limites de support plus claires.",
      ogDescription: "Créez, déboguez, documentez et préparez de meilleures ressources FiveM.",
    },
  },
};

/** Localized title/description for a translated page; falls back to English. */
export function pageMeta(path: string, locale: string): LocalizedMeta {
  const byLocale = PAGE_META[path] ?? {};
  const loc = normalizeLocale(locale);
  return byLocale[loc] ?? byLocale.en!;
}
