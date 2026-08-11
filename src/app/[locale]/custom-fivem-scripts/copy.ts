// Localizable copy for /custom-fivem-scripts (multilingual plan 2026-07-12).
// EVERY user-visible string lives here; the page renders COPY[locale] ?? COPY.en
// and derives its FAQ JSON-LD from the same object, so schema always matches
// the visible language. Price slots use {small}/{medium}/{large} placeholders
// filled at render time from the live SKU read — translations must keep the
// placeholders verbatim.
//
// Translation locks (reviewers enforce): FiveM, server.cfg, txAdmin, ESX,
// QBCore, QBox, Tebex, NUI, MDT, resource/script names, "Quasar Store",
// "FiveM Coach by Quasar", "Ship It Guarantee" stay in English. No income or
// player-count claims. No emoji, no em-dashes.
import type { Locale } from "@/i18n/config";

export interface TierCopy {
  /** Card display name, e.g. "Small build". */
  name: string;
  fits: readonly string[];
  example: string;
  /** CTA label; {name} placeholder receives the lowercased tier name. */
  cta: string;
}

export interface CustomScriptsCopy {
  meta: { title: string; description: string };
  eyebrow: string;
  h1: string;
  sub: string;
  /** {small}/{large} placeholders = live EUR price labels. */
  shortAnswerLabel: string;
  shortAnswer: string;
  chips: readonly string[];
  builds: {
    heading: string;
    featuredBadge: string;
    oneTime: string;
    tiers: readonly [TierCopy, TierCopy, TierCopy];
    sizerLead: string;
    sizerLink: string;
    sizerTail: string;
  };
  process: {
    heading: string;
    steps: readonly { t: string; s: string }[];
  };
  capabilities: { heading: string; items: readonly string[] };
  wrongBuy: {
    heading: string;
    body: string;
    compareCta: string;
    browseCta: string;
    /** Links to /compare/cfx-marketplace (official marketplace context). */
    marketplaceCta: string;
  };
  faq: {
    heading: string;
    /** {small}/{medium}/{large} placeholders in answers = live EUR labels. */
    items: readonly { q: string; a: string }[];
  };
  final: {
    heading: string;
    body: string;
    cta: string;
    relatedLead: string;
    relatedBuild: string;
    relatedOr: string;
    relatedHire: string;
  };
  /** Localized service-delivery disclosure (locked: delivery is in English). */
  deliveryNote: string;
}

const EN: CustomScriptsCopy = {
  meta: {
    title: "Custom FiveM Scripts: Fixed-Price Builds | FiveM Coach",
    description:
      "Custom FiveM scripts built to your framework by the senior team behind 60,000+ Quasar Store sales. Three fixed-price builds with handover and support.",
  },
  eyebrow: "Custom FiveM scripts",
  h1: "Custom FiveM scripts, built by the team behind 60,000+ script sales.",
  sub: "Describe the system you need. We scope it in writing, quote a fixed price, and senior Quasar developers build it for your framework. Original code, documented handover, and the team is still here after delivery.",
  shortAnswerLabel: "Short answer:",
  shortAnswer:
    "Custom FiveM script development at FiveM Coach by Quasar comes in three fixed-price builds, from {small} for a single focused system to {large} for a flagship multi-resource feature, scoped in writing before payment and delivered through a support ticket with install help included.",
  chips: ["6x Tebex Legends Award team", "2,000+ servers launched", "ESX, QBCore, QBox"],
  builds: {
    heading: "Three builds. Fixed prices. Written scope first.",
    featuredBadge: "Most scoped here",
    oneTime: "one-time",
    tiers: [
      {
        name: "Small build",
        fits: [
          "One focused system: a job, a minigame, a utility command set",
          "A single NUI screen or HUD element",
          "One framework, no third-party integrations",
        ],
        example: "Example: a custom fishing job with progression and payouts.",
        cta: "Scope a {name}",
      },
      {
        name: "Medium build",
        fits: [
          "A connected system: job + shop + stash, or gang territory logic",
          "Custom UI across 2-3 screens",
          "Integrations with your inventory, phone, or MDT",
        ],
        example: "Example: a dealership system with test drives, financing, and stock management.",
        cta: "Scope a {name}",
      },
      {
        name: "Large build",
        fits: [
          "A flagship feature: heist chains, progression systems, custom economy loops",
          "Multi-resource builds with database design and admin tooling",
          "Deep integration across your whole stack",
        ],
        example: "Example: a full illegal-economy arc from supply runs to laundering, with staff controls.",
        cta: "Scope a {name}",
      },
    ],
    sizerLead: "Not sure which size fits?",
    sizerLink: "Describe the system",
    sizerTail: "and we will size it for you before you pay anything.",
  },
  process: {
    heading: "How a build works",
    steps: [
      {
        t: "Scope it in writing",
        s: "You describe the system; we return exact deliverables, framework targets, and a fixed price before you pay.",
      },
      {
        t: "Senior developers build it",
        s: "The same team that ships Quasar Store resources writes your code. Original work, no repackaged leaks.",
      },
      {
        t: "Handover in your ticket",
        s: "Source, install instructions, and config documentation land in your service ticket, installed in dependency order.",
      },
      {
        t: "Covered by the Ship It Guarantee",
        s: "If the deliverable does not match the written scope, we keep working until it does.",
      },
    ],
  },
  capabilities: {
    heading: "What we build",
    items: [
      "Jobs, gangs, and progression systems",
      "Custom NUI interfaces and HUDs",
      "ESX, QBCore, and QBox integration",
      "Inventory, phone, and MDT integrations",
      "Framework conversions and migrations",
      "Economy loops, shops, and crafting",
      "Admin tooling and staff controls",
      "Performance-safe database design",
    ],
  },
  wrongBuy: {
    heading: "When custom is the wrong buy",
    body: "If a maintained store script already does what you need, buy that instead: it is cheaper, ships today, and gets updates without a scope. Custom is for systems that do not exist yet or must fit your stack exactly. We wrote an honest comparison so you can decide before spending anything.",
    compareCta: "Store scripts vs custom",
    browseCta: "Browse ready-made scripts",
    marketplaceCta: "How the Cfx Marketplace compares",
  },
  faq: {
    heading: "Common questions",
    items: [
      {
        q: "How much do custom FiveM scripts cost?",
        a: "Our builds are fixed-price: Small {small}, Medium {medium}, Large {large}. The size depends on scope, which we agree in writing before you pay. Open-market prices vary wildly because skill is unverified; a fixed scoped price is what removes that variance.",
      },
      {
        q: "How long does a custom script take?",
        a: "Small builds typically deliver within days, Medium builds in one to two weeks, and Large builds are scheduled per scope. Your written scope includes the delivery window before payment.",
      },
      {
        q: "Do I own the code?",
        a: "You receive the source with clear license terms in the handover. The work is original, written for your server, not a repackaged or leaked resource.",
      },
      {
        q: "Which frameworks do you support?",
        a: "ESX, QBCore, QBox, and standalone. We also convert existing resources between frameworks as part of a build.",
      },
      {
        q: "What if a store script already does what I need?",
        a: "Then buy the store script; it is cheaper and ships today. Custom is for systems that do not exist yet or need to fit your stack exactly. Our comparison of store scripts vs custom builds walks through the decision honestly.",
      },
      {
        q: "What happens after delivery?",
        a: "The handover includes install support in your ticket. If a framework update later breaks something, the team that wrote the code is still here, which is the difference between a team and a disappearing freelancer.",
      },
    ],
  },
  final: {
    heading: "Tell us what you need built.",
    body: "A written scope and a fixed price before any money moves. Run the vetting checklist from our hiring guide on us, too.",
    cta: "Scope my build",
    relatedLead: "Whole server, not one script?",
    relatedBuild: "Done-for-you server builds",
    relatedOr: "or",
    relatedHire: "how to hire a FiveM developer",
  },
  deliveryNote: "",
};

// Opus translation 2026-07-12, review-gated before LOCALIZED_PATHS goes live.
const PT_BR: CustomScriptsCopy = {
  meta: {
    title: "Scripts FiveM Personalizados: Projetos da Equipe Quasar",
    description:
      "Scripts FiveM personalizados para o seu framework, pela equipe por trás de mais de 60.000 vendas na Quasar Store. Três projetos com preço fixo e suporte.",
  },
  eyebrow: "Scripts FiveM personalizados",
  h1: "Scripts FiveM personalizados, feitos pela equipe por trás de mais de 60.000 vendas de scripts.",
  sub: "Descreva o sistema que você precisa. Definimos o escopo por escrito, passamos um preço fixo, e desenvolvedores sênior da Quasar constroem para o seu framework. Código original, entrega documentada, e a equipe continua aqui depois da entrega.",
  shortAnswerLabel: "Resposta rápida:",
  shortAnswer:
    "O desenvolvimento de scripts FiveM personalizados na FiveM Coach by Quasar vem em três projetos de preço fixo, de {small} para um único sistema focado até {large} para um sistema de destaque com vários resources, com escopo definido por escrito antes do pagamento e entregue por um ticket de suporte com ajuda na instalação incluída.",
  chips: ["Equipe 6x Tebex Legends Award", "Mais de 2.000 servidores lançados", "ESX, QBCore, QBox"],
  builds: {
    heading: "Três projetos. Preços fixos. Escopo por escrito primeiro.",
    featuredBadge: "O mais pedido aqui",
    oneTime: "pagamento único",
    tiers: [
      {
        name: "Projeto pequeno",
        fits: [
          "Um sistema focado: um job, um minigame, um conjunto de comandos utilitários",
          "Uma única tela NUI ou elemento de HUD",
          "Um framework, sem integrações de terceiros",
        ],
        example: "Exemplo: um job de pesca personalizado com progressão e recompensas.",
        cta: "Definir escopo de um {name}",
      },
      {
        name: "Projeto médio",
        fits: [
          "Um sistema conectado: job + loja + stash, ou lógica de território de gangue",
          "UI personalizada em 2 a 3 telas",
          "Integrações com o seu inventário, celular ou MDT",
        ],
        example: "Exemplo: um sistema de concessionária com test drives, financiamento e gestão de estoque.",
        cta: "Definir escopo de um {name}",
      },
      {
        name: "Projeto grande",
        fits: [
          "Um sistema de destaque: cadeias de assaltos, sistemas de progressão, loops de economia personalizados",
          "Projetos multi-resource com modelagem de banco de dados e ferramentas de admin",
          "Integração profunda em toda a sua stack",
        ],
        example: "Exemplo: um ciclo completo de economia ilegal, das corridas de suprimentos à lavagem de dinheiro, com controles de staff.",
        cta: "Definir escopo de um {name}",
      },
    ],
    sizerLead: "Não sabe qual tamanho serve?",
    sizerLink: "Descreva o sistema",
    sizerTail: "e nós definimos o tamanho para você antes de pagar qualquer coisa.",
  },
  process: {
    heading: "Como funciona um projeto",
    steps: [
      {
        t: "Escopo por escrito",
        s: "Você descreve o sistema; nós devolvemos entregáveis exatos, os frameworks alvo e um preço fixo antes de você pagar.",
      },
      {
        t: "Desenvolvedores sênior constroem",
        s: "A mesma equipe que publica os resources da Quasar Store escreve o seu código. Trabalho original, sem leaks reempacotados.",
      },
      {
        t: "Entrega no seu ticket",
        s: "Código-fonte, instruções de instalação e documentação de configuração chegam no seu ticket de atendimento, com tudo instalado na ordem de dependências.",
      },
      {
        t: "Coberto pela Ship It Guarantee",
        s: "Se a entrega não corresponder ao escopo por escrito, continuamos trabalhando até corresponder.",
      },
    ],
  },
  capabilities: {
    heading: "O que construímos",
    items: [
      "Jobs, gangues e sistemas de progressão",
      "Interfaces NUI e HUDs personalizados",
      "Integração com ESX, QBCore e QBox",
      "Integrações de inventário, celular e MDT",
      "Conversões e migrações de framework",
      "Loops de economia, lojas e crafting",
      "Ferramentas de admin e controles de staff",
      "Modelagem de banco de dados otimizada para performance",
    ],
  },
  wrongBuy: {
    heading: "Quando personalizado é a escolha errada",
    body: "Se um script de loja com manutenção já faz o que você precisa, compre esse: é mais barato, está pronto hoje e recebe atualizações sem escopo. Personalizado é para sistemas que ainda não existem ou que precisam encaixar exatamente na sua stack. Escrevemos uma comparação honesta para você decidir antes de gastar qualquer coisa.",
    compareCta: "Scripts de loja vs personalizados",
    browseCta: "Ver scripts prontos",
    marketplaceCta: "Como o Cfx Marketplace se compara",
  },
  faq: {
    heading: "Perguntas frequentes",
    items: [
      {
        q: "Quanto custam scripts FiveM personalizados?",
        a: "Nossos projetos têm preço fixo: Pequeno {small}, Médio {medium}, Grande {large}. O tamanho depende do escopo, que combinamos por escrito antes de você pagar. No mercado aberto, os preços variam muito porque a habilidade não é verificada; um preço fixo com escopo definido é o que elimina essa variação.",
      },
      {
        q: "Quanto tempo leva um script personalizado?",
        a: "Projetos pequenos costumam ser entregues em dias, projetos médios em uma a duas semanas, e projetos grandes são agendados conforme o escopo. Seu escopo por escrito inclui o prazo de entrega antes do pagamento.",
      },
      {
        q: "O código é meu?",
        a: "Você recebe o código-fonte com termos de licença claros na entrega. O trabalho é original, escrito para o seu servidor, não um resource reempacotado ou vazado.",
      },
      {
        q: "Quais frameworks vocês suportam?",
        a: "ESX, QBCore, QBox e standalone. Também convertemos resources existentes entre frameworks como parte de um projeto.",
      },
      {
        q: "E se um script de loja já faz o que eu preciso?",
        a: "Então compre o script de loja; é mais barato e está pronto hoje. Personalizado é para sistemas que ainda não existem ou que precisam encaixar exatamente na sua stack. Nossa comparação entre scripts de loja e projetos personalizados explica a decisão com honestidade.",
      },
      {
        q: "O que acontece depois da entrega?",
        a: "A entrega inclui suporte de instalação no seu ticket. Se uma atualização de framework quebrar algo mais tarde, a equipe que escreveu o código continua aqui, e essa é a diferença entre uma equipe e um freelancer que some.",
      },
    ],
  },
  final: {
    heading: "Conte o que você precisa construir.",
    body: "Um escopo por escrito e um preço fixo antes de qualquer pagamento. Aplique o checklist de avaliação do nosso guia de contratação na gente também.",
    cta: "Definir o escopo do meu projeto",
    relatedLead: "Servidor inteiro, não só um script?",
    relatedBuild: "Servidores feitos para você",
    relatedOr: "ou",
    relatedHire: "como contratar um desenvolvedor FiveM",
  },
  deliveryNote: "Coaching, tickets e suporte são conduzidos em inglês.",
};

// Opus translation 2026-07-12, review-gated before LOCALIZED_PATHS goes live.
const ES: CustomScriptsCopy = {
  meta: {
    title: "Scripts FiveM personalizados: a medida del equipo Quasar",
    description:
      "Scripts FiveM personalizados para tu framework, por el equipo detrás de más de 60.000 ventas en Quasar Store. Tres proyectos a precio fijo con soporte.",
  },
  eyebrow: "Scripts FiveM personalizados",
  h1: "Scripts FiveM personalizados, creados por el equipo detrás de más de 60.000 ventas de scripts.",
  sub: "Describe el sistema que necesitas. Definimos el alcance por escrito, te damos un precio fijo y los desarrolladores senior de Quasar lo crean para tu framework. Código original, entrega documentada y un equipo que sigue aquí después de la entrega.",
  shortAnswerLabel: "Respuesta corta:",
  shortAnswer:
    "El desarrollo de scripts FiveM personalizados en FiveM Coach by Quasar se ofrece en tres proyectos a precio fijo, desde {small} para un único sistema concreto hasta {large} para una función estrella de varios recursos, con el alcance definido por escrito antes de pagar y entregado mediante un ticket de soporte con ayuda de instalación incluida.",
  chips: ["Equipo 6x Tebex Legends Award", "Más de 2.000 servidores lanzados", "ESX, QBCore, QBox"],
  builds: {
    heading: "Tres proyectos. Precios fijos. Alcance por escrito primero.",
    featuredBadge: "El más solicitado",
    oneTime: "pago único",
    tiers: [
      {
        name: "Proyecto pequeño",
        fits: [
          "Un único sistema concreto: un trabajo, un minijuego, un conjunto de comandos de utilidad",
          "Una sola pantalla NUI o elemento del HUD",
          "Un solo framework, sin integraciones de terceros",
        ],
        example: "Ejemplo: un trabajo de pesca personalizado con progresión y pagos.",
        cta: "Definir un {name}",
      },
      {
        name: "Proyecto mediano",
        fits: [
          "Un sistema conectado: trabajo + tienda + stash, o lógica de territorios de bandas",
          "Interfaz personalizada en 2-3 pantallas",
          "Integraciones con tu inventario, teléfono o MDT",
        ],
        example: "Ejemplo: un sistema de concesionario con pruebas de conducción, financiación y gestión de stock.",
        cta: "Definir un {name}",
      },
      {
        name: "Proyecto grande",
        fits: [
          "Una función estrella: cadenas de atracos, sistemas de progresión, bucles de economía personalizados",
          "Desarrollos de varios recursos con diseño de base de datos y herramientas de administración",
          "Integración profunda en todo tu stack",
        ],
        example: "Ejemplo: un arco completo de economía ilegal, desde rutas de suministro hasta blanqueo, con controles de staff.",
        cta: "Definir un {name}",
      },
    ],
    sizerLead: "¿No sabes qué tamaño encaja?",
    sizerLink: "Describe el sistema",
    sizerTail: "y lo dimensionamos por ti antes de que pagues nada.",
  },
  process: {
    heading: "Cómo funciona un proyecto",
    steps: [
      {
        t: "Definimos el alcance por escrito",
        s: "Tú describes el sistema; nosotros te devolvemos entregables exactos, los frameworks objetivo y un precio fijo antes de que pagues.",
      },
      {
        t: "Desarrolladores senior lo crean",
        s: "El mismo equipo que publica recursos en Quasar Store escribe tu código. Trabajo original, sin leaks reempaquetados.",
      },
      {
        t: "Entrega en tu ticket",
        s: "El código fuente, las instrucciones de instalación y la documentación de configuración llegan a tu ticket de servicio, con todo instalado en el orden de dependencias correcto.",
      },
      {
        t: "Cubierto por la Ship It Guarantee",
        s: "Si el resultado no coincide con el alcance acordado por escrito, seguimos trabajando hasta que lo haga.",
      },
    ],
  },
  capabilities: {
    heading: "Lo que desarrollamos",
    items: [
      "Trabajos, bandas y sistemas de progresión",
      "Interfaces NUI y HUDs personalizados",
      "Integración con ESX, QBCore y QBox",
      "Integraciones de inventario, teléfono y MDT",
      "Conversiones y migraciones de framework",
      "Bucles de economía, tiendas y crafteo",
      "Herramientas de administración y controles de staff",
      "Diseño de base de datos optimizado para el rendimiento",
    ],
  },
  wrongBuy: {
    heading: "Cuándo un desarrollo a medida no te conviene",
    body: "Si un script de la tienda con mantenimiento ya hace lo que necesitas, cómpralo en su lugar: es más barato, está disponible hoy y recibe actualizaciones sin necesidad de un alcance. Lo personalizado es para sistemas que aún no existen o que deben encajar en tu stack con exactitud. Escribimos una comparación honesta para que decidas antes de gastar nada.",
    compareCta: "Scripts de la tienda vs personalizados",
    browseCta: "Explora scripts ya hechos",
    marketplaceCta: "Cómo se compara el Cfx Marketplace",
  },
  faq: {
    heading: "Preguntas frecuentes",
    items: [
      {
        q: "¿Cuánto cuestan los scripts FiveM personalizados?",
        a: "Nuestros proyectos son a precio fijo: Pequeño {small}, Mediano {medium}, Grande {large}. El tamaño depende del alcance, que acordamos por escrito antes de que pagues. Los precios del mercado abierto varían enormemente porque no se verifica la habilidad; un precio fijo con alcance cerrado es lo que elimina esa variabilidad.",
      },
      {
        q: "¿Cuánto tarda un script personalizado?",
        a: "Los proyectos pequeños suelen entregarse en días, los medianos en una o dos semanas, y los grandes se programan según el alcance. Tu alcance por escrito incluye el plazo de entrega antes del pago.",
      },
      {
        q: "¿El código es mío?",
        a: "Recibes el código fuente con condiciones de licencia claras en la entrega. El trabajo es original, escrito para tu servidor, no un recurso filtrado ni reempaquetado.",
      },
      {
        q: "¿Qué frameworks son compatibles?",
        a: "ESX, QBCore, QBox y standalone. También convertimos recursos existentes entre frameworks como parte de un proyecto.",
      },
      {
        q: "¿Y si un script de la tienda ya hace lo que necesito?",
        a: "Entonces compra el script de la tienda; es más barato y está disponible hoy. Lo personalizado es para sistemas que aún no existen o que necesitan encajar en tu stack con exactitud. Nuestra comparación entre scripts de la tienda y desarrollos a medida repasa la decisión con honestidad.",
      },
      {
        q: "¿Qué pasa después de la entrega?",
        a: "La entrega incluye soporte de instalación en tu ticket. Si una actualización del framework rompe algo más adelante, el equipo que escribió el código sigue aquí, que es la diferencia entre un equipo y un freelancer que desaparece.",
      },
    ],
  },
  final: {
    heading: "Cuéntanos qué necesitas construir.",
    body: "Un alcance por escrito y un precio fijo antes de pagar nada. Y aplícanos también la checklist de verificación de nuestra guía de contratación.",
    cta: "Definir mi proyecto",
    relatedLead: "¿Un servidor completo, no un solo script?",
    relatedBuild: "Servidores completos hechos para ti",
    relatedOr: "o",
    relatedHire: "cómo contratar a un desarrollador FiveM",
  },
  deliveryNote: "El coaching, los tickets de soporte y la asistencia se ofrecen en inglés.",
};

// Opus translation 2026-07-12, review-gated before LOCALIZED_PATHS goes live.
const FR: CustomScriptsCopy = {
  meta: {
    title: "Scripts FiveM sur mesure : builds cadrés par l'équipe Quasar",
    description:
      "Scripts FiveM sur mesure pour votre framework, par l'équipe derrière plus de 60 000 ventes sur le Quasar Store. Trois builds à prix fixe avec support.",
  },
  eyebrow: "Scripts FiveM sur mesure",
  h1: "Scripts FiveM sur mesure, développés par l'équipe derrière plus de 60 000 ventes de scripts.",
  sub: "Décrivez le système dont vous avez besoin. Nous le cadrons par écrit, établissons un prix fixe, et les développeurs seniors de Quasar le développent pour votre framework. Code original, remise documentée, et l'équipe est toujours là après la livraison.",
  shortAnswerLabel: "Réponse courte :",
  shortAnswer:
    "Le développement de scripts FiveM sur mesure chez FiveM Coach by Quasar se décline en trois builds à prix fixe, de {small} pour un système unique et ciblé à {large} pour une fonctionnalité phare multi-resource, cadrés par écrit avant paiement et livrés via un ticket de support avec l'aide à l'installation incluse.",
  chips: ["Équipe 6x Tebex Legends Award", "Plus de 2 000 serveurs lancés", "ESX, QBCore, QBox"],
  builds: {
    heading: "Trois builds. Prix fixes. Cadrage écrit d'abord.",
    featuredBadge: "Le plus demandé ici",
    oneTime: "paiement unique",
    tiers: [
      {
        name: "Petit build",
        fits: [
          "Un système ciblé : un job, un minijeu, un ensemble de commandes utilitaires",
          "Un seul écran NUI ou élément de HUD",
          "Un seul framework, sans intégrations tierces",
        ],
        example: "Exemple : un job de pêche sur mesure avec progression et gains.",
        cta: "Cadrez un {name}",
      },
      {
        name: "Build moyen",
        fits: [
          "Un système connecté : job + shop + stash, ou logique de territoires de gang",
          "UI personnalisée sur 2-3 écrans",
          "Intégrations avec votre inventaire, téléphone ou MDT",
        ],
        example: "Exemple : un système de concession avec essais routiers, financement et gestion des stocks.",
        cta: "Cadrez un {name}",
      },
      {
        name: "Grand build",
        fits: [
          "Une fonctionnalité phare : chaînes de braquages, systèmes de progression, boucles économiques sur mesure",
          "Builds multi-resource avec conception de base de données et outils d'administration",
          "Intégration profonde sur l'ensemble de votre stack",
        ],
        example: "Exemple : un arc complet d'économie illégale, des courses d'approvisionnement au blanchiment, avec contrôles pour le staff.",
        cta: "Cadrez un {name}",
      },
    ],
    sizerLead: "Vous ne savez pas quelle taille convient ?",
    sizerLink: "Décrivez le système",
    sizerTail: "et nous le dimensionnerons pour vous avant tout paiement.",
  },
  process: {
    heading: "Comment se déroule un build",
    steps: [
      {
        t: "Cadrage par écrit",
        s: "Vous décrivez le système ; nous renvoyons les livrables exacts, les frameworks cibles et un prix fixe avant que vous ne payiez.",
      },
      {
        t: "Des développeurs seniors le développent",
        s: "La même équipe qui publie les resources du Quasar Store écrit votre code. Un travail original, pas de fuites reconditionnées.",
      },
      {
        t: "Remise dans votre ticket",
        s: "Le code source, les instructions d'installation et la documentation de configuration arrivent dans votre ticket de service, installés dans l'ordre des dépendances.",
      },
      {
        t: "Couvert par la Ship It Guarantee",
        s: "Si le livrable ne correspond pas au cadrage écrit, nous continuons à travailler jusqu'à ce que ce soit le cas.",
      },
    ],
  },
  capabilities: {
    heading: "Ce que nous développons",
    items: [
      "Jobs, gangs et systèmes de progression",
      "Interfaces NUI et HUD personnalisées",
      "Intégration ESX, QBCore et QBox",
      "Intégrations d'inventaire, de téléphone et de MDT",
      "Conversions et migrations de framework",
      "Boucles économiques, shops et crafting",
      "Outils d'administration et contrôles pour le staff",
      "Conception de base de données optimisée pour les performances",
    ],
  },
  wrongBuy: {
    heading: "Quand le sur-mesure n'est pas le bon achat",
    body: "Si un script du store maintenu fait déjà ce dont vous avez besoin, achetez-le plutôt : il est moins cher, disponible aujourd'hui, et reçoit des mises à jour sans cadrage. Le sur-mesure est fait pour les systèmes qui n'existent pas encore ou qui doivent s'intégrer exactement à votre stack. Nous avons rédigé une comparaison honnête pour que vous puissiez décider avant de dépenser quoi que ce soit.",
    compareCta: "Scripts du store vs sur-mesure",
    browseCta: "Parcourir les scripts prêts à l'emploi",
    marketplaceCta: "Comment se compare le Cfx Marketplace",
  },
  faq: {
    heading: "Questions fréquentes",
    items: [
      {
        q: "Combien coûtent les scripts FiveM sur mesure ?",
        a: "Nos builds sont à prix fixe : Petit {small}, Moyen {medium}, Grand {large}. La taille dépend du périmètre, que nous convenons par écrit avant paiement. Sur le marché libre, les prix varient énormément car les compétences ne sont pas vérifiées ; un prix fixe et cadré est ce qui élimine cette variabilité.",
      },
      {
        q: "Combien de temps prend un script sur mesure ?",
        a: "Les petits builds sont généralement livrés en quelques jours, les builds moyens en une à deux semaines, et les grands builds sont planifiés selon le périmètre. Votre cadrage écrit inclut le délai de livraison avant paiement.",
      },
      {
        q: "Suis-je propriétaire du code ?",
        a: "Vous recevez le code source avec des conditions de licence claires lors de la remise. Le travail est original, écrit pour votre serveur, pas une resource reconditionnée ou issue d'une fuite.",
      },
      {
        q: "Quels frameworks prenez-vous en charge ?",
        a: "ESX, QBCore, QBox et standalone. Nous convertissons aussi des resources existantes d'un framework à l'autre dans le cadre d'un build.",
      },
      {
        q: "Et si un script du store fait déjà ce dont j'ai besoin ?",
        a: "Alors achetez le script du store ; il est moins cher et disponible aujourd'hui. Le sur-mesure est fait pour les systèmes qui n'existent pas encore ou qui doivent s'intégrer exactement à votre stack. Notre comparaison entre scripts du store et builds sur mesure détaille honnêtement ce choix.",
      },
      {
        q: "Que se passe-t-il après la livraison ?",
        a: "La remise inclut une aide à l'installation dans votre ticket. Si une mise à jour de framework casse quelque chose plus tard, l'équipe qui a écrit le code est toujours là, et c'est la différence entre une équipe et un freelance qui disparaît.",
      },
    ],
  },
  final: {
    heading: "Dites-nous ce que vous voulez faire développer.",
    body: "Un cadrage écrit et un prix fixe avant tout mouvement d'argent. Appliquez-nous aussi la checklist de vérification de notre guide de recrutement.",
    cta: "Cadrer mon build",
    relatedLead: "Un serveur entier, pas un seul script ?",
    relatedBuild: "Builds de serveur clés en main",
    relatedOr: "ou",
    relatedHire: "comment recruter un développeur FiveM",
  },
  deliveryNote: "Le support, les tickets et l'accompagnement sont assurés en anglais.",
};

// Opus translation 2026-07-12, review-gated before LOCALIZED_PATHS goes live.
const DE: CustomScriptsCopy = {
  meta: {
    title: "FiveM Scripts erstellen lassen: Builds vom Quasar-Team",
    description:
      "Individuelle FiveM Scripts für dein Framework vom Senior-Team hinter mehr als 60.000 Quasar Store Verkäufen. Drei Builds zum Festpreis mit Support.",
  },
  eyebrow: "Individuelle FiveM Scripts",
  h1: "FiveM Scripts erstellen lassen, gebaut vom Team hinter mehr als 60.000 Script-Verkäufen.",
  sub: "Beschreib das System, das du brauchst. Wir halten den Umfang schriftlich fest, nennen dir einen Festpreis, und Senior-Entwickler von Quasar bauen es für dein Framework. Eigener Code, dokumentierte Übergabe, und das Team ist auch nach der Lieferung noch da.",
  shortAnswerLabel: "Kurz gesagt:",
  shortAnswer:
    "Individuelle FiveM Script-Entwicklung bei FiveM Coach by Quasar gibt es in drei Builds zum Festpreis, von {small} für ein einzelnes, fokussiertes System bis {large} für ein Flaggschiff-Feature über mehrere Resources, vor der Zahlung schriftlich festgehalten und über ein Support-Ticket geliefert, inklusive Hilfe bei der Installation.",
  chips: ["6x Tebex Legends Award-Team", "Mehr als 2.000 Server gestartet", "ESX, QBCore, QBox"],
  builds: {
    heading: "Drei Builds. Festpreise. Erst der schriftliche Umfang.",
    featuredBadge: "Am häufigsten gewählt",
    oneTime: "einmalig",
    tiers: [
      {
        name: "Kleiner Build",
        fits: [
          "Ein fokussiertes System: ein Job, ein Minigame, ein Set nützlicher Commands",
          "Ein einzelner NUI-Screen oder ein HUD-Element",
          "Ein Framework, keine Drittanbieter-Integrationen",
        ],
        example: "Beispiel: ein eigener Angel-Job mit Progression und Auszahlungen.",
        cta: "Kleinen Build anfragen",
      },
      {
        name: "Mittlerer Build",
        fits: [
          "Ein verbundenes System: Job + Shop + Stash, oder Gang-Territorien-Logik",
          "Eigene UI über 2 bis 3 Screens",
          "Integrationen mit deinem Inventory, Phone oder MDT",
        ],
        example: "Beispiel: ein Autohaus-System mit Probefahrten, Finanzierung und Bestandsverwaltung.",
        cta: "Mittleren Build anfragen",
      },
      {
        name: "Großer Build",
        fits: [
          "Ein Flaggschiff-Feature: Heist-Ketten, Progressions-Systeme, eigene Economy-Loops",
          "Multi-Resource-Builds mit Datenbank-Design und Admin-Tools",
          "Tiefe Integration über deinen gesamten Stack",
        ],
        example: "Beispiel: ein kompletter Illegal-Economy-Bogen von Supply-Runs bis zur Geldwäsche, mit Staff-Kontrollen.",
        cta: "Großen Build anfragen",
      },
    ],
    sizerLead: "Nicht sicher, welche Größe passt?",
    sizerLink: "Beschreib das System",
    sizerTail: "und wir bestimmen die Größe für dich, bevor du irgendetwas bezahlst.",
  },
  process: {
    heading: "So läuft ein Build ab",
    steps: [
      {
        t: "Umfang schriftlich festlegen",
        s: "Du beschreibst das System; wir liefern dir genau definierte Leistungen, Ziel-Frameworks und einen Festpreis, bevor du zahlst.",
      },
      {
        t: "Senior-Entwickler bauen es",
        s: "Dasselbe Team, das Quasar Store Resources veröffentlicht, schreibt deinen Code. Eigene Arbeit, keine umgepackten Leaks.",
      },
      {
        t: "Übergabe in deinem Ticket",
        s: "Quellcode, Installationsanleitung und Konfigurations-Dokumentation landen in deinem Service-Ticket, installiert in der richtigen Abhängigkeits-Reihenfolge.",
      },
      {
        t: "Abgedeckt durch die Ship It Guarantee",
        s: "Wenn das Ergebnis nicht dem schriftlichen Umfang entspricht, arbeiten wir weiter, bis es passt.",
      },
    ],
  },
  capabilities: {
    heading: "Was wir bauen",
    items: [
      "Jobs, Gangs und Progressions-Systeme",
      "Eigene NUI-Interfaces und HUDs",
      "ESX-, QBCore- und QBox-Integration",
      "Inventory-, Phone- und MDT-Integrationen",
      "Framework-Konvertierungen und Migrationen",
      "Economy-Loops, Shops und Crafting",
      "Admin-Tools und Staff-Kontrollen",
      "Performance-sicheres Datenbank-Design",
    ],
  },
  wrongBuy: {
    heading: "Wann individuell der falsche Kauf ist",
    body: "Wenn ein gepflegtes Store-Script bereits das kann, was du brauchst, kauf lieber das: Es ist günstiger, sofort verfügbar und bekommt Updates ohne Scoping-Aufwand. Individuell ist für Systeme, die es noch nicht gibt oder die exakt zu deinem Stack passen müssen. Wir haben einen ehrlichen Vergleich geschrieben, damit du entscheiden kannst, bevor du etwas ausgibst.",
    compareCta: "Store-Scripts vs. individuell",
    browseCta: "Fertige Scripts durchstöbern",
    marketplaceCta: "Wie der Cfx Marketplace abschneidet",
  },
  faq: {
    heading: "Häufige Fragen",
    items: [
      {
        q: "Was kosten individuelle FiveM Scripts?",
        a: "Unsere Builds haben einen Festpreis: Klein {small}, Mittel {medium}, Groß {large}. Die Größe hängt vom Umfang ab, den wir vor der Zahlung schriftlich festhalten. Preise auf dem freien Markt schwanken enorm, weil das Können unbestätigt ist; ein Festpreis mit fest umrissenem Umfang ist genau das, was diese Schwankung beseitigt.",
      },
      {
        q: "Wie lange dauert ein individuelles Script?",
        a: "Kleine Builds liefern wir typischerweise innerhalb von Tagen, mittlere Builds in ein bis zwei Wochen, und große Builds werden je nach Umfang eingeplant. Dein schriftlicher Umfang enthält das Lieferfenster schon vor der Zahlung.",
      },
      {
        q: "Gehört mir der Code?",
        a: "Du erhältst den Quellcode mit klaren Lizenzbedingungen in der Übergabe. Die Arbeit ist original, für deinen Server geschrieben, keine umgepackte oder geleakte Resource.",
      },
      {
        q: "Welche Frameworks unterstützt ihr?",
        a: "ESX, QBCore, QBox und Standalone. Wir konvertieren bestehende Resources im Rahmen eines Builds auch zwischen Frameworks.",
      },
      {
        q: "Was, wenn ein Store-Script schon kann, was ich brauche?",
        a: "Dann kauf das Store-Script; es ist günstiger und sofort verfügbar. Individuell ist für Systeme, die es noch nicht gibt oder die exakt zu deinem Stack passen müssen. Unser Vergleich von Store-Scripts und individuellen Builds führt ehrlich durch die Entscheidung.",
      },
      {
        q: "Was passiert nach der Lieferung?",
        a: "Die Übergabe enthält Installations-Support in deinem Ticket. Wenn ein Framework-Update später etwas kaputt macht, ist das Team, das den Code geschrieben hat, immer noch da, und genau das ist der Unterschied zwischen einem Team und einem Freelancer, der verschwindet.",
      },
    ],
  },
  final: {
    heading: "Sag uns, was du bauen lassen willst.",
    body: "Ein schriftlicher Umfang und ein Festpreis, bevor Geld fließt. Wende die Prüfliste aus unserem Hiring-Guide ruhig auch auf uns an.",
    cta: "Meinen Build anfragen",
    relatedLead: "Ganzer Server, nicht nur ein Script?",
    relatedBuild: "Schlüsselfertige Server-Builds",
    relatedOr: "oder",
    relatedHire: "wie du einen FiveM Entwickler beauftragst",
  },
  deliveryNote: "Hinweis: Coaching, Tickets und Support werden auf Englisch abgewickelt.",
};

// Per-locale entries land here per translation phase (5.1 FR, 5.2 ES, 5.3
// PT-BR, 5.4 DE). A locale must ALSO be registered in LOCALIZED_PATHS for
// "/custom-fivem-scripts" before it is advertised to crawlers.
export const CUSTOM_SCRIPTS_COPY: Partial<Record<Locale, CustomScriptsCopy>> & {
  en: CustomScriptsCopy;
} = {
  en: EN,
  fr: FR,
  es: ES,
  de: DE,
  "pt-BR": PT_BR,
};

/** Fill {placeholder} slots in localized strings. */
export function fillSlots(text: string, slots: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => slots[key] ?? `{${key}}`);
}

