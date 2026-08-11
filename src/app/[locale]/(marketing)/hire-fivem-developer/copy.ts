// Localizable copy for /hire-fivem-developer (multilingual plan 2026-07-12).
// Every user-visible string lives here; the page renders COPY[locale] ??
// COPY.en and derives FAQ JSON-LD from the same object.
//
// Translation locks (reviewers enforce): FiveM, server.cfg, txAdmin, ESX,
// QBCore, QBox (also written Qbox), Tebex, Cfx.re, Fiverr, Upwork, Guru,
// Discord, "Quasar Store", "FiveM Coach by Quasar" stay in English. No income
// or player-count claims. No emoji, no em-dashes. Venue trade-off honesty is
// the page's strategy — translations must not soften the concessions.
import type { Locale } from "@/i18n/config";

export interface HireDevCopy {
  meta: { title: string; description: string };
  h1: string;
  shortAnswerLabel: string;
  shortAnswer: string;
  valueCards: readonly { t: string; s: string }[];
  whatIs: { heading: string; body: string };
  venues: {
    heading: string;
    intro: string;
    colVenue: string;
    colGood: string;
    colBad: string;
    goodLabel: string;
    badLabel: string;
    rows: readonly { venue: string; good: string; bad: string }[];
  };
  checklist: {
    heading: string;
    intro: string;
    items: readonly { t: string; s: string }[];
  };
  whatWeBuild: { heading: string; items: readonly string[] };
  /** Optional named engagement process (EN-first). Locales without it skip the
   *  section so no page ships half-translated; add per translation phase. */
  process?: { heading: string; steps: readonly { t: string; s: string }[] };
  /** Optional trust visuals (EN-first): proof-band lead + section headings for
   *  the Quasar video showcase, the team, and testimonials. Locales without it
   *  skip those sections (the testimonial quotes are English-only regardless). */
  visuals?: {
    proofLead: string;
    videosHeading: string;
    videosSub: string;
    teamHeading: string;
    teamSub: string;
    reviewsHeading: string;
    reviewsSub: string;
  };
  cta: string;
  related: {
    lead: string;
    customLink: string;
    mid: string;
    buildLink: string;
    comma: string;
    stackLink: string;
    orBrowse: string;
    storeLink: string;
    tail: string;
  };
  /** One sentence routing undecided buyers to /compare/freelancers. */
  compareRoutes: { lead: string; link: string };
  /** Optional single contextual link to /fivem-server-for-sale (2026-07-23
   *  commercial page). EN-only for now; locales without it skip the line. */
  forSale?: { lead: string; link: string; tail: string };
  faq: { heading: string; items: readonly { q: string; a: string }[] };
  /** Localized delivery-language disclosure (locked: delivery is in English). */
  deliveryNote: string;
}

const EN: HireDevCopy = {
  meta: {
    // 2026-07-23 research: "fivem developer for hire" (90/mo) outweighs
    // "hire fivem developer" (10/mo); title leads with the bigger variant,
    // the H1 keeps the hire-first phrasing so both n-grams are covered.
    title: "FiveM Developer for Hire: Vetting and Prices | FiveM Coach",
    description:
      "How to hire a FiveM developer without getting burned: price benchmarks, a 6-point vetting checklist, scam red flags, and scoped work from the Quasar team.",
  },
  h1: "Hire a FiveM developer from the team behind 60,000+ script sales",
  shortAnswerLabel: "Short answer:",
  shortAnswer:
    "Hiring a FiveM developer on the open market means hourly or per-project rates where skill and reliability vary widely. FiveM Coach by Quasar sells scoped development hours from senior developers on the team behind 60,000+ Quasar Store script sales, so you know the deliverable and the price before you start. We build custom scripts, framework integration, server setup, Tebex, and performance fixes, then hand them over.",
  valueCards: [
    { t: "Custom scripts", s: "Built to your stack and framework, not a generic template." },
    { t: "Scoped delivery", s: "Fixed hours, clear deliverable, a real timeline." },
    { t: "Senior team", s: "The people other FiveM businesses already buy from." },
  ],
  whatIs: {
    heading: "What is a FiveM developer?",
    body: "A FiveM developer builds and configures the resources that run a FiveM server: custom Lua scripts, framework integration (ESX, QBCore, Qbox), server configuration, Tebex setup, and performance work. The difference between a hobbyist and a professional is whether the code holds up under a full server, the stack is installed in the right dependency order, and the resources stay optimized. That is what you are actually hiring for.",
  },
  venues: {
    heading: "Where to find a FiveM developer for hire (honest trade-offs)",
    intro:
      "There are four places server owners actually hire. Each one is the right answer for a different job, including the ones we do not sell.",
    colVenue: "Venue",
    colGood: "Where it wins",
    colBad: "Where it hurts",
    goodLabel: "Where it wins: ",
    badLabel: "Where it hurts: ",
    rows: [
      {
        venue: "Freelance marketplaces (Fiverr, Upwork, Guru)",
        good: "Cheapest for small, well-defined one-off jobs: a config tweak, a car pack install, one bug fix. Reviews give some signal. If that is your job, hire there; a freelancer is the cheaper call for it.",
        bad: "Skill varies wildly under identical gig titles. Scope creep and abandonment after payment are the complaints owners raise most often in community threads, and no marketplace review step checks FiveM code for originality, so repackaged leaks can slip through.",
      },
      {
        venue: "Cfx.re forum Server Bazaar",
        good: "The most FiveM-native talent pool. Developers post real portfolios and framework specialties; community history is visible.",
        bad: "No escrow, no platform protection. You are wiring money to a forum handle on trust.",
      },
      {
        venue: "Discord dev-for-hire servers",
        good: "Fast responses, sometimes genuinely skilled people between projects.",
        bad: "Widely regarded as the riskiest venue: no reviews, no recourse, disposable identities.",
      },
      {
        venue: "A vetted team (what we sell)",
        good: "Scoped deliverable and price before you pay, senior developers with a public track record, and the team is still there after delivery.",
        bad: "Costs more than a marketplace gig. If your job is one small tweak, a freelancer is the cheaper call.",
      },
    ],
  },
  checklist: {
    heading: "The 6-point vetting checklist (use it on us too)",
    intro:
      "The recurring hiring disasters in FiveM follow the same script: pay up front, get silence, or get a zip of repackaged leaked code that breaks on the next framework update. Every one of them is preventable with six questions asked before money moves.",
    items: [
      {
        t: "Ask which framework versions they ship weekly",
        s: "ESX, QBCore, and Qbox move fast. A developer who cannot name what changed recently in your framework will deliver code written for last year's version.",
      },
      {
        t: "Ask to connect to a live server running their work",
        s: "Screenshots and video prove nothing; leaked scripts demo fine. A server you can join, running their resources under real player load, is the strongest portfolio that exists in FiveM. Any serious developer, including us, should be able to point you at live servers running their work.",
      },
      {
        t: "Get the deliverable in writing before paying",
        s: "Exact resources, framework, handover format, and what support is included. Most disputes start with a scope that only ever existed in chat.",
      },
      {
        t: "Never pay 100% up front to an unvetted stranger",
        s: "Milestones or escrow for marketplace hires. The recurring failure mode is simple: full payment, then silence, or a download link to an outdated framework version. A written scope from a public team changes the math: you know exactly what you are owed and who owes it, which is what a premium buys.",
      },
      {
        t: "Ask if the code is original and whether you own it",
        s: "Repackaged leaked scripts are a real problem in this market: they demo fine, then break with every update and are unsupportable. You want original work and clear ownership or license terms in the handover.",
      },
      {
        t: "Ask what happens after delivery",
        s: "A framework update will eventually break something. Know up front whether fixes are included, billable, or unavailable because the developer is gone.",
      },
    ],
  },
  whatWeBuild: {
    heading: "What we build",
    items: [
      "Custom Lua scripts and resources",
      "ESX, QBCore, and Qbox integration",
      "Server configuration and launch setup",
      "Tebex store and monetization setup",
      "Performance fixes and resource cleanup",
      "Full done-for-you server builds",
    ],
  },
  process: {
    heading: "How hiring us works",
    steps: [
      {
        t: "Tell us the build",
        s: "Send a short brief: what you need, your framework (ESX, QBCore, or Qbox), and your timeline. No account or payment to start.",
      },
      {
        t: "Get a written scope and fixed price",
        s: "We reply with the exact resources, the deliverable, and the price before any work or payment. You know what you are buying and what it costs up front.",
      },
      {
        t: "We build it",
        s: "Senior developers from the Quasar Store team build to your stack in the correct dependency order, tested under load, not a generic template.",
      },
      {
        t: "Handover and support",
        s: "You receive the resources with clear ownership, plus exactly what post-delivery support is included, in writing.",
      },
    ],
  },
  visuals: {
    proofLead: "Trusted across the FiveM ecosystem",
    videosHeading: "What the team builds",
    videosSub:
      "A sample of live Quasar Store products the same team has shipped. Every one runs in production on real servers.",
    teamHeading: "The team you're hiring",
    teamSub:
      "Not an anonymous marketplace handle. These are the people behind FiveM Coach and Quasar Store.",
    reviewsHeading: "What people say about working with the team",
    reviewsSub:
      "Real feedback from server owners and developers the team has worked with.",
  },
  cta: "Tell us what you need to build",
  related: {
    lead: "Know exactly what script you need? See",
    customLink: "custom FiveM script builds",
    mid: "with fixed prices. Want the whole server, not just a script? See",
    buildLink: "done-for-you FiveM server builds",
    comma: ", the",
    stackLink: "recommended script stack",
    orBrowse: ", or browse the",
    storeLink: "Quasar Store",
    tail: "for ready-made resources.",
  },
  compareRoutes: {
    lead: "Still weighing a marketplace freelancer against a vetted team?",
    link: "Compare hiring routes",
  },
  forSale: {
    lead: "Prefer a finished server over hiring for hourly work?",
    link: "See FiveM servers for sale",
    tail: "one-time packages from EUR 590.",
  },
  faq: {
    heading: "Common questions",
    items: [
      {
        q: "How much does it cost to hire a FiveM developer?",
        a: "Marketplace gigs commonly list anywhere from under 10 to a few hundred dollars for setups and small script work, and hourly freelance rates for FiveM work typically land in the tens of dollars per hour. The spread is wide because skill is unverified: two gigs with the same title can deliver a stable custom resource or a repackaged leak. Scoped work from a vetted senior team costs more per hour and removes that variance: you know the deliverable, the price, and who supports it before you pay.",
      },
      {
        q: "Is Fiverr good for hiring FiveM developers?",
        a: "For small, well-defined one-off jobs, it can be: reviews give some signal and prices are low. For a full server build or anything you depend on commercially, the risk profile changes: scope creep, abandonment after payment, and repackaged leaked scripts are the recurring failure modes owners report. If you hire there, use the vetting checklist on this page.",
      },
      {
        q: "Why not just learn it myself from YouTube?",
        a: "You can, and for a hobby server you should. But if your time is worth more than the hours, or you need custom scripts and a stable launch on a deadline, done-for-you development from the team behind 60,000+ script sales is faster and lower-risk than trial and error.",
      },
      {
        q: "What can you build?",
        a: "Custom scripts, framework integration (ESX, QBCore, Qbox), server configuration, Tebex setup, performance and resource cleanup, and full server builds. If it runs on FiveM, the Quasar team has shipped it.",
      },
      {
        q: "How do I find a trustworthy FiveM developer?",
        a: "Ask for portfolio work on your exact framework, a scoped fixed-price deliverable in writing, and who is responsible for fixing bugs after handover. Freelance rates for FiveM work vary widely, and reliability, not price, is the real risk: two gigs with the same title can deliver a stable resource or a repackaged leak.",
      },
    ],
  },
  deliveryNote: "",
};

// Opus translation 2026-07-12, review-gated before LOCALIZED_PATHS goes live.
const PT_BR: HireDevCopy = {
  meta: {
    title: "Contratar desenvolvedor FiveM: preços e golpes | FiveM Coach",
    description:
      "Como contratar um desenvolvedor FiveM sem se queimar: preços de mercado, checklist de avaliação de 6 pontos e sinais de golpe.",
  },
  h1: "Contrate um desenvolvedor FiveM da equipe por trás de mais de 60.000 vendas de scripts",
  shortAnswerLabel: "Resposta rápida:",
  shortAnswer:
    "Contratar um desenvolvedor FiveM no mercado aberto significa valores por hora ou por projeto, onde habilidade e confiabilidade variam muito. A FiveM Coach by Quasar vende horas de desenvolvimento com escopo definido de desenvolvedores sênior da equipe por trás de mais de 60.000 vendas de scripts na Quasar Store, então você sabe o entregável e o preço antes de começar. Construímos scripts personalizados, integração de framework, configuração de servidor, Tebex e correções de performance, e depois entregamos tudo.",
  valueCards: [
    { t: "Scripts personalizados", s: "Feitos para a sua stack e framework, não um template genérico." },
    { t: "Entrega com escopo", s: "Horas fixas, entregável claro, um prazo real." },
    { t: "Equipe sênior", s: "As pessoas de quem outras empresas de FiveM já compram." },
  ],
  whatIs: {
    heading: "O que é um desenvolvedor FiveM?",
    body: "Um desenvolvedor FiveM constrói e configura os resources que fazem um servidor FiveM rodar: scripts Lua personalizados, integração de framework (ESX, QBCore, Qbox), configuração de servidor, setup de Tebex e trabalho de performance. A diferença entre um amador e um profissional é se o código aguenta um servidor cheio, se a stack é instalada na ordem certa de dependências e se os resources continuam otimizados. É isso que você está de fato contratando.",
  },
  venues: {
    heading: "Onde encontrar um desenvolvedor FiveM para contratar (prós e contras honestos)",
    intro:
      "Existem quatro lugares onde os donos de servidor realmente contratam. Cada um é a resposta certa para um tipo de trabalho diferente, inclusive os que nós não vendemos.",
    colVenue: "Canal",
    colGood: "Onde se destaca",
    colBad: "Onde dói",
    goodLabel: "Onde se destaca: ",
    badLabel: "Onde dói: ",
    rows: [
      {
        venue: "Marketplaces de freelance (Fiverr, Upwork, Guru)",
        good: "Mais barato para trabalhos pontuais pequenos e bem definidos: um ajuste de config, a instalação de um car pack, uma correção de bug. As avaliações servem de referência. Se é esse o seu trabalho, contrate lá; um freelancer é a opção mais barata para isso.",
        bad: "A habilidade varia muito sob títulos de gig idênticos. Aumento de escopo e abandono depois do pagamento são as reclamações que os donos mais levantam em tópicos da comunidade, e nenhuma etapa de avaliação de marketplace checa a originalidade do código FiveM, então leaks reempacotados conseguem passar.",
      },
      {
        venue: "Server Bazaar do fórum Cfx.re",
        good: "O grupo de talentos mais nativo do FiveM. Os desenvolvedores publicam portfólios reais e especialidades de framework; o histórico na comunidade fica visível.",
        bad: "Sem escrow, sem proteção da plataforma. Você está transferindo dinheiro para um usuário de fórum na base da confiança.",
      },
      {
        venue: "Servidores de Discord de devs para contratar",
        good: "Respostas rápidas, às vezes pessoas genuinamente habilidosas entre um projeto e outro.",
        bad: "Amplamente considerado o canal mais arriscado: sem avaliações, sem a quem recorrer, identidades descartáveis.",
      },
      {
        venue: "Uma equipe verificada (o que nós vendemos)",
        good: "Entregável e preço com escopo definido antes de você pagar, desenvolvedores sênior com histórico público, e a equipe continua lá depois da entrega.",
        bad: "Custa mais que um gig de marketplace. Se o seu trabalho é um pequeno ajuste, um freelancer é a opção mais barata.",
      },
    ],
  },
  checklist: {
    heading: "O checklist de avaliação de 6 pontos (use na gente também)",
    intro:
      "Os desastres recorrentes de contratação no FiveM seguem sempre o mesmo roteiro: você paga adiantado e recebe silêncio, ou recebe um zip de código vazado e reempacotado que quebra na próxima atualização de framework. Todos eles são evitáveis com seis perguntas feitas antes de mover o dinheiro.",
    items: [
      {
        t: "Pergunte quais versões de framework eles entregam toda semana",
        s: "ESX, QBCore e Qbox evoluem rápido. Um desenvolvedor que não consegue dizer o que mudou recentemente no seu framework vai entregar código escrito para a versão do ano passado.",
      },
      {
        t: "Peça para entrar em um servidor no ar rodando o trabalho deles",
        s: "Screenshots e vídeo não provam nada; scripts vazados funcionam bem numa demo. Um servidor em que você pode entrar, rodando os resources deles sob carga real de jogadores, é o portfólio mais forte que existe no FiveM. Qualquer desenvolvedor sério, inclusive nós, deve conseguir te indicar servidores no ar rodando o próprio trabalho.",
      },
      {
        t: "Consiga o entregável por escrito antes de pagar",
        s: "Resources exatos, framework, formato de entrega e o que o suporte inclui. A maioria das disputas começa com um escopo que só existiu no chat.",
      },
      {
        t: "Nunca pague 100% adiantado para um desconhecido não verificado",
        s: "Marcos de entrega ou escrow para contratações em marketplace. O modo de falha recorrente é simples: pagamento total, depois silêncio, ou um link de download para uma versão desatualizada de framework. Um escopo por escrito de uma equipe pública muda a conta: você sabe exatamente o que te devem e quem deve, e é isso que um preço premium compra.",
      },
      {
        t: "Pergunte se o código é original e se ele é seu",
        s: "Scripts vazados e reempacotados são um problema real nesse mercado: funcionam bem numa demo, depois quebram a cada atualização e não dá para dar suporte. Você quer trabalho original e termos claros de propriedade ou licença na entrega.",
      },
      {
        t: "Pergunte o que acont…4174 tokens truncated…ptimisées. C'est précisément pour ça que vous recrutez.",
  },
  venues: {
    heading: "Où trouver un développeur FiveM à recruter (compromis honnêtes)",
    intro:
      "Il existe quatre endroits où les propriétaires de serveur recrutent vraiment. Chacun est la bonne réponse pour un besoin différent, y compris ceux que nous ne vendons pas.",
    colVenue: "Canal",
    colGood: "Là où il l'emporte",
    colBad: "Là où ça coince",
    goodLabel: "Là où il l'emporte : ",
    badLabel: "Là où ça coince : ",
    rows: [
      {
        venue: "Marketplaces freelance (Fiverr, Upwork, Guru)",
        good: "Le moins cher pour de petites tâches ponctuelles bien définies : un réglage de config, l'installation d'un car pack, une correction de bug. Les avis donnent quelques indications. Si c'est votre besoin, recrutez là ; un freelance est le choix le moins cher pour ça.",
        bad: "Le niveau varie énormément sous des intitulés de gig identiques. La dérive du périmètre et l'abandon après paiement sont les plaintes que les propriétaires soulèvent le plus souvent dans les fils de discussion communautaires, et aucune étape de vérification des marketplaces ne contrôle l'originalité du code FiveM, si bien que des fuites reconditionnées peuvent passer.",
      },
      {
        venue: "Server Bazaar du forum Cfx.re",
        good: "Le vivier de talents le plus natif de FiveM. Les développeurs publient de vrais portfolios et leurs spécialités de framework ; l'historique communautaire est visible.",
        bad: "Pas de séquestre, aucune protection de plateforme. Vous virez de l'argent à un pseudo de forum sur la confiance.",
      },
      {
        venue: "Serveurs Discord de développeurs à recruter",
        good: "Des réponses rapides, parfois des personnes vraiment compétentes entre deux projets.",
        bad: "Largement considéré comme le canal le plus risqué : pas d'avis, aucun recours, des identités jetables.",
      },
      {
        venue: "Une équipe vérifiée (ce que nous vendons)",
        good: "Un livrable et un prix cadrés avant de payer, des développeurs seniors avec un historique public, et l'équipe est toujours là après la livraison.",
        bad: "Coûte plus cher qu'un gig de marketplace. Si votre besoin se limite à un petit réglage, un freelance est le choix le moins cher.",
      },
    ],
  },
  checklist: {
    heading: "La checklist de vérification en 6 points (appliquez-la à nous aussi)",
    intro:
      "Les désastres de recrutement récurrents dans FiveM suivent toujours le même scénario : payer d'avance, obtenir le silence, ou recevoir un zip de code fuité et reconditionné qui casse à la prochaine mise à jour de framework. Chacun d'eux est évitable avec six questions posées avant tout mouvement d'argent.",
    items: [
      {
        t: "Demandez quelles versions de framework ils livrent chaque semaine",
        s: "ESX, QBCore et Qbox évoluent vite. Un développeur incapable de citer ce qui a changé récemment dans votre framework livrera du code écrit pour la version de l'an dernier.",
      },
      {
        t: "Demandez à vous connecter à un serveur en ligne qui fait tourner leur travail",
        s: "Les captures d'écran et les vidéos ne prouvent rien ; les scripts fuités font une belle démo. Un serveur que vous pouvez rejoindre, qui fait tourner leurs resources sous une vraie charge de joueurs, est le portfolio le plus solide qui existe dans FiveM. Tout développeur sérieux, nous compris, devrait pouvoir vous indiquer des serveurs en ligne qui font tourner son travail.",
      },
      {
        t: "Obtenez le livrable par écrit avant de payer",
        s: "Les resources exactes, le framework, le format de remise, et ce que le support inclut. La plupart des litiges commencent avec un périmètre qui n'a existé que dans le chat.",
      },
      {
        t: "Ne payez jamais 100 % d'avance à un inconnu non vérifié",
        s: "Des paliers de paiement ou un séquestre pour les recrutements sur marketplace. Le scénario d'échec récurrent est simple : paiement complet, puis silence, ou un lien de téléchargement vers une version de framework obsolète. Un périmètre écrit d'une équipe publique change la donne : vous savez exactement ce qui vous est dû et qui vous le doit, et c'est ce qu'achète un tarif premium.",
      },
      {
        t: "Demandez si le code est original et si vous en êtes propriétaire",
        s: "Les scripts fuités et reconditionnés sont un vrai problème sur ce marché : ils font une belle démo, puis cassent à chaque mise à jour et sont impossibles à maintenir. Vous voulez un travail original et des conditions de propriété ou de licence claires lors de la remise.",
      },
      {
        t: "Demandez ce qui se passe après la livraison",
        s: "Une mise à jour de framework finira par casser quelque chose. Sachez d'avance si les correctifs sont inclus, facturables, ou indisponibles parce que le développeur a disparu.",
      },
    ],
  },
  whatWeBuild: {
    heading: "Ce que nous développons",
    items: [
      "Scripts Lua et resources sur mesure",
      "Intégration ESX, QBCore et Qbox",
      "Configuration serveur et mise en place du lancement",
      "Mise en place du store Tebex et de la monétisation",
      "Correctifs de performance et nettoyage des resources",
      "Builds de serveur complets clés en main",
    ],
  },
  cta: "Dites-nous ce que vous devez développer",
  related: {
    lead: "Vous savez exactement quel script il vous faut ? Voir",
    customLink: "les builds de scripts FiveM sur mesure",
    mid: "à prix fixe. Vous voulez le serveur entier, pas juste un script ? Voir",
    buildLink: "les builds de serveur FiveM clés en main",
    comma: ", le",
    stackLink: "stack de scripts recommandé",
    orBrowse: ", ou parcourez le",
    storeLink: "Quasar Store",
    tail: "pour des resources prêtes à l'emploi.",
  },
  compareRoutes: {
    lead: "Vous hésitez encore entre un freelance de marketplace et une équipe vérifiée ?",
    link: "Comparez les options de recrutement",
  },
  faq: {
    heading: "Questions fréquentes",
    items: [
      {
        q: "Combien coûte le recrutement d'un développeur FiveM ?",
        a: "Les gigs de marketplace affichent couramment de moins de 10 à quelques centaines de dollars pour des installations et de petits travaux de script, et les tarifs horaires en freelance pour le travail FiveM se situent en général dans les dizaines de dollars de l'heure. L'écart est large parce que les compétences ne sont pas vérifiées : deux gigs au même intitulé peuvent livrer une resource sur mesure stable ou une fuite reconditionnée. Le travail cadré par une équipe senior vérifiée coûte plus cher de l'heure et supprime cette variabilité : vous connaissez le livrable, le prix, et qui en assure le support avant de payer.",
      },
      {
        q: "Fiverr est-il bon pour recruter des développeurs FiveM ?",
        a: "Pour de petites tâches ponctuelles bien définies, ça peut l'être : les avis donnent quelques indications et les prix sont bas. Pour un build de serveur complet ou tout ce dont vous dépendez commercialement, le profil de risque change : dérive du périmètre, abandon après paiement, et scripts fuités et reconditionnés sont les scénarios d'échec récurrents que rapportent les propriétaires. Si vous recrutez là, utilisez la checklist de vérification de cette page.",
      },
      {
        q: "Pourquoi ne pas apprendre moi-même sur YouTube ?",
        a: "Vous le pouvez, et pour un serveur de loisir vous devriez. Mais si votre temps vaut plus que les heures passées, ou si vous avez besoin de scripts sur mesure et d'un lancement stable pour une échéance, le développement clés en main par l'équipe derrière plus de 60 000 ventes de scripts est plus rapide et moins risqué que les tâtonnements.",
      },
      {
        q: "Que pouvez-vous développer ?",
        a: "Des scripts sur mesure, l'intégration de framework (ESX, QBCore, Qbox), la configuration serveur, la mise en place de Tebex, l'optimisation des performances et le nettoyage des resources, et des builds de serveur complets. Si ça tourne sur FiveM, l'équipe Quasar l'a déjà livré.",
      },
      {
        q: "Comment trouver un développeur FiveM fiable ?",
        a: "Demandez un portfolio de travaux sur votre framework exact, un livrable cadré à prix fixe par écrit, et qui est responsable de corriger les bugs après la livraison. Les tarifs freelance pour le travail FiveM varient beaucoup, et la fiabilité, pas le prix, est le vrai risque : deux gigs au même intitulé peuvent livrer une resource stable et sur mesure ou une fuite reconditionnée.",
      },
    ],
  },
  deliveryNote: "Le support, les tickets et l'accompagnement sont assurés en anglais.",
};

// Opus translation 2026-07-12, review-gated before LOCALIZED_PATHS goes live.
const DE: HireDevCopy = {
  meta: {
    title: "FiveM Entwickler beauftragen: Preise & Tipps | FiveM Coach",
    description:
      "Wie du einen FiveM Entwickler beauftragst: Marktpreise, 6-Punkte-Prüfliste, Warnsignale für Betrug und feste Umfänge vom Quasar-Team.",
  },
  h1: "FiveM Entwickler beauftragen, aus dem Team hinter mehr als 60.000 Script-Verkäufen",
  shortAnswerLabel: "Kurz gesagt:",
  shortAnswer:
    "Einen FiveM Entwickler auf dem freien Markt zu beauftragen bedeutet Stunden- oder Projektpreise, bei denen Können und Zuverlässigkeit stark schwanken. FiveM Coach by Quasar verkauft Entwicklungsstunden mit festem Umfang von Senior-Entwicklern aus dem Team hinter mehr als 60.000 Quasar Store Script-Verkäufen, damit du das Ergebnis und den Preis schon vor dem Start kennst. Wir bauen individuelle Scripts, Framework-Integration, Server-Setup, Tebex und Performance-Fixes, und übergeben sie dir dann.",
  valueCards: [
    { t: "Individuelle Scripts", s: "Gebaut für deinen Stack und dein Framework, keine generische Vorlage." },
    { t: "Lieferung mit festem Umfang", s: "Feste Stunden, klares Ergebnis, ein realistischer Zeitplan." },
    { t: "Senior-Team", s: "Die Leute, bei denen andere FiveM Unternehmen schon einkaufen." },
  ],
  whatIs: {
    heading: "Was ist ein FiveM Entwickler?",
    body: "Ein FiveM Entwickler baut und konfiguriert die Resources, die einen FiveM Server betreiben: individuelle Lua-Scripts, Framework-Integration (ESX, QBCore, Qbox), Server-Konfiguration, Tebex-Setup und Performance-Arbeit. Der Unterschied zwischen einem Hobby-Entwickler und einem Profi ist, ob der Code standhält, wenn der Server voll ausgelastet ist, ob der Stack in der richtigen Abhängigkeits-Reihenfolge installiert ist und ob die Resources optimiert bleiben. Genau dafür beauftragst du eigentlich jemanden.",
  },
  venues: {
    heading: "Wo du einen FiveM Entwickler zum Beauftragen findest (ehrliche Abwägungen)",
    intro:
      "Es gibt vier Orte, an denen Server-Owner tatsächlich jemanden beauftragen. Jeder davon ist die richtige Antwort für eine andere Aufgabe, auch die, die wir nicht verkaufen.",
    colVenue: "Anlaufpunkt",
    colGood: "Wo er punktet",
    colBad: "Wo es wehtut",
    goodLabel: "Wo er punktet: ",
    badLabel: "Wo es wehtut: ",
    rows: [
      {
        venue: "Freelance-Marktplätze (Fiverr, Upwork, Guru)",
        good: "Am günstigsten für kleine, klar definierte Einzelaufträge: eine Config-Anpassung, die Installation eines Car Packs, ein einzelner Bugfix. Bewertungen geben ein gewisses Signal. Wenn das deine Aufgabe ist, beauftrag dort jemanden; ein Freelancer ist dafür die günstigere Wahl.",
        bad: "Das Können schwankt bei identischen Gig-Titeln enorm. Ausufernder Umfang und Verschwinden nach der Zahlung sind die Beschwerden, die Owner in Community-Threads am häufigsten nennen, und kein Prüfschritt eines Marktplatzes kontrolliert FiveM Code auf Originalität, sodass umgepackte Leaks durchrutschen können.",
      },
      {
        venue: "Cfx.re Forum Server Bazaar",
        good: "Der FiveM-nativste Talent-Pool. Entwickler posten echte Portfolios und Framework-Spezialisierungen; die Community-Historie ist sichtbar.",
        bad: "Keine Treuhand, kein Plattform-Schutz. Du überweist Geld auf Vertrauensbasis an einen Forum-Account.",
      },
      {
        venue: "Discord Dev-for-Hire-Server",
        good: "Schnelle Antworten, manchmal wirklich fähige Leute zwischen zwei Projekten.",
        bad: "Gilt weithin als riskantester Anlaufpunkt: keine Bewertungen, keine Handhabe, wegwerfbare Identitäten.",
      },
      {
        venue: "Ein geprüftes Team (was wir verkaufen)",
        good: "Festgelegtes Ergebnis und Preis, bevor du zahlst, Senior-Entwickler mit öffentlich nachweisbarer Erfolgsbilanz, und das Team ist auch nach der Lieferung noch da.",
        bad: "Kostet mehr als ein Gig auf einem Marktplatz. Wenn deine Aufgabe nur eine kleine Anpassung ist, ist ein Freelancer die günstigere Wahl.",
      },
    ],
  },
  checklist: {
    heading: "Die 6-Punkte-Prüfliste (nutz sie auch bei uns)",
    intro:
      "Die wiederkehrenden Desaster beim Beauftragen in FiveM folgen immer demselben Muster: im Voraus zahlen, dann Funkstille, oder ein Zip mit umgepacktem, geleaktem Code, der beim nächsten Framework-Update kaputtgeht. Jedes davon lässt sich mit sechs Fragen verhindern, die du stellst, bevor Geld fließt.",
    items: [
      {
        t: "Frag, welche Framework-Versionen sie wöchentlich ausliefern",
        s: "ESX, QBCore und Qbox entwickeln sich schnell. Ein Entwickler, der nicht sagen kann, was sich kürzlich in deinem Framework geändert hat, liefert Code, der für die Version vom letzten Jahr geschrieben ist.",
      },
      {
        t: "Bitte darum, dich auf einen Live-Server mit seiner Arbeit zu verbinden",
        s: "Screenshots und Videos beweisen nichts; geleakte Scripts sehen in der Demo gut aus. Ein Server, dem du beitreten kannst und auf dem seine Resources unter echter Spielerlast laufen, ist das stärkste Portfolio, das es in FiveM gibt. Jeder seriöse Entwickler, wir eingeschlossen, sollte dir Live-Server zeigen können, auf denen seine Arbeit läuft.",
      },
      {
        t: "Lass dir das Ergebnis vor der Zahlung schriftlich geben",
        s: "Genaue Resources, Framework, Übergabe-Format und welcher Support enthalten ist. Die meisten Streitigkeiten beginnen mit einem Umfang, der immer nur im Chat existiert hat.",
      },
      {
        t: "Zahl niemals 100 % im Voraus an einen ungeprüften Fremden",
        s: "Meilensteine oder Treuhand bei Beauftragungen über Marktplätze. Das wiederkehrende Fehlermuster ist simpel: volle Zahlung, dann Funkstille, oder ein Download-Link zu einer veralteten Framework-Version. Ein schriftlicher Umfang von einem öffentlich sichtbaren Team ändert die Rechnung: Du weißt genau, was dir zusteht und wer es dir schuldet, und genau dafür zahlst du einen Aufpreis.",
      },
      {
        t: "Frag, ob der Code original ist und ob er dir gehört",
        s: "Umgepackte, geleakte Scripts sind ein echtes Problem in diesem Markt: Sie sehen in der Demo gut aus, gehen dann bei jedem Update kaputt, und es gibt keinen Support dafür. Du willst eigene Arbeit und klare Eigentums- oder Lizenzbedingungen in der Übergabe.",
      },
      {
        t: "Frag, was nach der Lieferung passiert",
        s: "Ein Framework-Update wird irgendwann etwas kaputt machen. Kläre vorab, ob Fixes enthalten sind, berechnet werden oder gar nicht verfügbar sind, weil der Entwickler weg ist.",
      },
    ],
  },
  whatWeBuild: {
    heading: "Was wir bauen",
    items: [
      "Individuelle Lua-Scripts und Resources",
      "ESX-, QBCore- und Qbox-Integration",
      "Server-Konfiguration und Launch-Setup",
      "Tebex-Store und Monetarisierungs-Setup",
      "Performance-Fixes und Resource-Bereinigung",
      "Komplette, schlüsselfertige Server-Builds",
    ],
  },
  cta: "Sag uns, was du bauen lassen willst",
  related: {
    lead: "Weißt du genau, welches Script du brauchst? Wirf einen Blick auf",
    customLink: "individuelle FiveM Script-Builds",
    mid: "mit Festpreisen. Willst du den ganzen Server, nicht nur ein Script? Wirf einen Blick auf",
    buildLink: "schlüsselfertige FiveM Server-Builds",
    comma: ", den",
    stackLink: "empfohlenen Script-Stack",
    orBrowse: ", oder durchstöber den",
    storeLink: "Quasar Store",
    tail: "nach fertigen Resources.",
  },
  compareRoutes: {
    lead: "Schwankst du noch zwischen einem Marktplatz-Freelancer und einem geprüften Team?",
    link: "Vergleiche die Optionen",
  },
  faq: {
    heading: "Häufige Fragen",
    items: [
      {
        q: "Was kostet es, einen FiveM Entwickler zu beauftragen?",
        a: "Gigs auf Marktplätzen listen für Setups und kleine Script-Arbeiten häufig irgendwo zwischen unter 10 und ein paar Hundert Dollar, und Stunden-Sätze von Freelancern für FiveM Arbeit liegen typischerweise im zweistelligen Dollarbereich pro Stunde. Die Spanne ist groß, weil das Können unbestätigt ist: Zwei Gigs mit demselben Titel können eine stabile, individuelle Resource oder einen umgepackten Leak liefern. Mit festem Umfang gebuchte Arbeit von einem geprüften Senior-Team kostet mehr pro Stunde und beseitigt diese Schwankung: Du kennst das Ergebnis, den Preis und weißt, wer es supportet, bevor du zahlst.",
      },
      {
        q: "Ist Fiverr gut, um FiveM Entwickler zu beauftragen?",
        a: "Für kleine, klar definierte Einzelaufträge kann es das sein: Bewertungen geben ein gewisses Signal und die Preise sind niedrig. Für einen kompletten Server-Build oder alles, worauf du kommerziell angewiesen bist, ändert sich das Risikoprofil: ausufernder Umfang, Verschwinden nach der Zahlung und umgepackte, geleakte Scripts sind die wiederkehrenden Fehlermuster, von denen Owner berichten. Wenn du dort jemanden beauftragst, nutz die Prüfliste auf dieser Seite.",
      },
      {
        q: "Warum nicht einfach selbst über YouTube lernen?",
        a: "Kannst du, und für einen Hobby-Server solltest du das auch. Aber wenn deine Zeit mehr wert ist als die Stunden, oder wenn du individuelle Scripts und einen stabilen Launch zu einem Termin brauchst, ist schlüsselfertige Entwicklung vom Team hinter mehr als 60.000 Script-Verkäufen schneller und risikoärmer als Versuch und Irrtum.",
      },
      {
        q: "Was könnt ihr bauen?",
        a: "Individuelle Scripts, Framework-Integration (ESX, QBCore, Qbox), Server-Konfiguration, Tebex-Setup, Performance- und Resource-Bereinigung und komplette Server-Builds. Wenn es auf FiveM läuft, hat das Quasar-Team es schon ausgeliefert.",
      },
      {
        q: "Wie finde ich einen vertrauenswürdigen FiveM Entwickler?",
        a: "Frag nach Portfolio-Arbeiten auf genau deinem Framework, einem schriftlich festgelegten Ergebnis zum Festpreis, und wer nach der Übergabe für Bugfixes zuständig ist. Freelancer-Stundensätze für FiveM Arbeit schwanken stark, und Zuverlässigkeit, nicht der Preis, ist das eigentliche Risiko: zwei Gigs mit demselben Titel können eine stabile, individuelle Resource oder einen umgepackten Leak liefern.",
      },
    ],
  },
  deliveryNote: "Hinweis: Coaching, Tickets und Support werden auf Englisch abgewickelt.",
};

// Per-locale entries land here per translation phase; the locale must ALSO be
// registered in LOCALIZED_PATHS for "/hire-fivem-developer".
export const HIRE_DEV_COPY: Partial<Record<Locale, HireDevCopy>> & {
  en: HireDevCopy;
} = {
  en: EN,
  fr: FR,
  es: ES,
  de: DE,
  "pt-BR": PT_BR,
};

