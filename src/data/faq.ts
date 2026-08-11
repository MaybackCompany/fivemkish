/**
 * Single source of truth for landing-page FAQ.
 *
 * Why: previously duplicated across AboutContent.tsx (i18n consumer),
 * LandingPage.tsx (FAQPage JSON-LD), and risked drifting strings.
 *
 * Shape:
 *   - `FAQ_ITEMS`: keyed for next-intl lookup via `faq.items.<key>`
 *     and `faq.answers.<key>`. The literal `q`/`a` here are English fallbacks.
 *   - `a` may contain `\n\n` to split a featured-snippet summary (first chunk,
 *     ≤25 words) from the supporting detail. The UI bolds the summary; JSON-LD
 *     joins both halves so Google sees the complete answer.
 *   - `category`: one of plans / onboarding / refunds / help / stack.
 *
 * JSON-LD is NOT built from this module. LandingPage resolves each key through
 * next-intl first and flattens `\n\n` there (LandingPage.tsx:163), so the
 * FAQPage schema always matches the language actually on screen.
 */

export type FaqCategory = "plans" | "onboarding" | "refunds" | "help" | "stack";

export interface FaqItem {
  key: string;
  q: string;
  a: string;
  category: FaqCategory;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    key: "q1",
    category: "onboarding",
    q: "What is FiveM Coach by Quasar?",
    a: "FiveM Coach is the build-and-launch side of Quasar Store, the #1 FiveM script store. We already make the scripts. Now the same team helps you build the server around them.\n\nThree ways in: do it yourself, build it with us, or have us build it for you. You pick how much help you want.",
  },
  {
    key: "q17",
    category: "help",
    q: "Why should I trust Quasar to coach my server?",
    a: "Because we run Quasar Store, the #1 FiveM script store. We are not advising from the sidelines. We make the scripts and build the servers ourselves, so you work with the people other FiveM businesses already buy from.\n\nWe work in English, German, Spanish, French, and Dutch.",
  },
  {
    key: "q20",
    category: "help",
    q: "Can I do this from free videos?",
    a: "Free videos get you a server folder. They cannot audit your actual server, fix your resource conflicts, or tell you what to do next.\n\nWe review your real build, give you a roadmap, and stay with you through launch, Discord, Tebex, and growth. That is the part free videos leave out.",
  },
  {
    key: "q21",
    category: "stack",
    q: "I already bought scripts. Can you still help?",
    a: "Yes. The free Server Checkup is built for exactly this. We look at what you own and tell you what to keep, what to fix, what to replace, and what to delay.\n\nMost owners do not need more scripts. They need the right install order and a stack that fits together. We stop the random buying first.",
  },
  {
    key: "q22",
    category: "onboarding",
    q: "What if I am not technical?",
    a: "The path is built for owners, not only developers. You can launch a working server without writing code, and we tell you exactly when hiring help is worth it.\n\nIf you want the technical work done for you, Enterprise is a one-time outcome package: our team builds the whole server for you.",
  },
  {
    key: "q2",
    category: "plans",
    q: "Is FiveM Coach by Quasar just a course library?",
    a: "No. Playbooks and guides are one part of Builder. The rest is setup checks, build plans, reviews, and direct access to people who have actually shipped servers.\n\nBuilder is self-serve. Elite adds reviews and a guidance channel. Enterprise is hands-on, our team builds with you. Content alone does not fix a broken server. Working with someone who has does.",
  },
  {
    key: "q4",
    category: "stack",
    q: "What if I don't know whether I use ESX, QBCore, or QBox?",
    a: "Start with the free Server Checkup. It identifies your FiveM framework (ESX, QBCore, Qbox, standalone, or a mix) before you spend another dollar on scripts.\n\nMost beginner servers break because resources from different frameworks get installed together. We read your server.cfg and resource list and tell you exactly what is safe to add next.",
  },
  {
    key: "q14",
    category: "stack",
    q: "Do I need to know Lua to start?",
    a: "No. You can launch a working FiveM roleplay server with existing Quasar Store and community scripts without writing a line of Lua.\n\nIf you want to learn, the developer track covers Lua, the FiveM API, ESX/QBCore exports, ox_lib, and NUI in a real-project order, not toy examples.",
  },
  {
    key: "q3",
    category: "plans",
    q: "Do you install scripts for me?",
    a: "Yes, on Enterprise our team installs and configures your FiveM scripts for you. On Builder you install them yourself with our step-by-step guidance; on Elite we review your install before you go live.\n\nEither way you avoid the usual mess: missing dependencies, wrong server.cfg order, and ESX/QBCore conflicts that break a server on launch.",
  },
  {
    key: "q15",
    category: "onboarding",
    q: "How long does it take to launch a FiveM server?",
    a: "A focused beginner can launch a playable FiveM server in 1 to 2 weeks with the right framework, hosting, and 8 to 12 core scripts.\n\nWeek one is framework, server.cfg, txAdmin, database, and core scripts. Week two is Discord, rules, and a soft launch. Enterprise can compress this when you need it faster.",
  },
  {
    key: "q8",
    category: "plans",
    q: "What plan should I choose?",
    a: "Most owners pick Elite. You build your server, we plan it with you and review every move.\n\nGo Builder if you want to do it solo. Go Enterprise if you want our team to build the whole server for you as a one-time package. Not sure? Book a call and we will point you to the right one.",
  },
  {
    key: "q9",
    category: "plans",
    q: "Do members get better pricing?",
    a: "Yes, two of them. Every paying member gets 15% off Quasar Store scripts: ask in Discord and we hand you the code.\n\nYou also get member pricing on services in our store, 5% off on Builder and 10% off on Elite and Enterprise, applied automatically at checkout once you are signed in.",
  },
  {
    key: "q18",
    category: "plans",
    q: "Do Elite and Enterprise include free VPS hosting?",
    a: "Yes. Elite and Enterprise both include one month of free VPS hosting, so you can launch and test your FiveM server without paying for hosting up front.\n\nIt is one of several bonuses in those plans, with the roadmap written within 48 hours of kickoff, the private ticket lane, and the monthly live sessions. After the free month you keep it running at normal rates.",
  },
  {
    key: "q11",
    category: "onboarding",
    q: "How fast can I get my build plan?",
    a: "On Elite and Enterprise, your first FiveM build roadmap arrives within 48 hours of onboarding.\n\nBuilder gives you the structured build paths instantly, so you can start right away. Elite roadmaps include your framework choice, a script shortlist, and a launch checklist.",
  },
  {
    key: "q13",
    category: "help",
    q: "How does support work?",
    a: "All support runs on Discord, where FiveM server owners and developers already are. Builder uses the community channel; Elite gets a private channel with reviews and Q&A; Enterprise gets a dedicated project channel with build updates, 30 days of post-launch support, and three months of Elite access, with ongoing execution available through the Server maintenance plan.\n\nResponse speed steps up by plan: community-paced on Builder, same-business-day on Elite, priority with named contacts on Enterprise.",
  },
  {
    key: "q5",
    category: "help",
    q: "Can you help me get more players?",
    a: "Yes. We help with what actually grows a FiveM server: picking a niche, a stable build, Discord setup, launch timing, and retention loops. We do not promise player counts.\n\nGrowth follows a clear niche, a server that works, and a reason to come back. We help with all three and share what has worked on real servers.",
  },
  {
    key: "q6",
    category: "plans",
    q: "Can I make money with FiveM?",
    a: "Yes, through Tebex: donations, perks, and script sales, all under Cfx.re and Tebex rules. We help you set the store up the compliant way so you do not risk a ban.\n\nWe never promise revenue. What a server makes depends entirely on your product, your audience, and your follow-through.",
  },
  {
    key: "q7",
    category: "stack",
    q: "Is Tebex required for monetization?",
    a: "Yes. Tebex is the only payment processor allowed under FiveM and Cfx.re rules, so all server monetization runs through it: donations, perks, priority queue, and script sales.\n\nUsing outside processors risks a server ban. We help you set up a Tebex store that is compliant and actually converts.",
  },
  {
    key: "q16",
    category: "help",
    q: "Do you work with broken or existing servers, or only new builds?",
    a: "Both. We fix broken and half-built FiveM servers all the time. The free Server Checkup works the same way: map what is there, find what is blocking launch, and decide what stays and what gets cut.\n\nA broken server is often faster to fix than a fresh build, since the framework is already chosen. Bring your server.cfg and resource list.",
  },
  {
    key: "q19",
    category: "refunds",
    q: "What does the Ship It Guarantee mean?",
    a: "It is a delivery promise, not money-back. Each plan states exactly what we stand behind.\n\nOn Elite we write your kickoff roadmap, refresh it quarterly, and answer your private tickets at set response times while you build. On Enterprise our team builds until the agreed server is delivered and running; Server Base deliveries run 10 to 14 days, and if delivery slips on our side the work continues at no extra cost. Builder is cancel anytime with no lock-in and no outcome guarantee. We stand behind a clear plan and real reviews, never player counts or revenue.",
  },
  {
    key: "q12",
    category: "refunds",
    q: "What if it doesn't work for me?",
    a: "Then we keep showing up. The Ship It Guarantee is not a money-back promise. On Elite you get your roadmap, reviews, and direct answers at set response times while you build. On Enterprise our team builds until the agreed server is delivered, at no extra cost.\n\nBuilder is cancel anytime, no lock-in, so you are never stuck paying for something that is not moving you forward. Tell us where you are blocked and we point you at the next step.",
  },
  {
    key: "q23",
    category: "refunds",
    q: "How is this different from hiring a freelance dev?",
    a: "A freelancer runs roughly $30 to $80 an hour and disappears when the gig ends. You get a team behind 60,000+ scripts sold and 2,000+ servers launched, plus a plan, reviews, and the Ship It Guarantee behind every plan.\n\nWith a freelancer, quality and reliability vary and you carry all the risk. With us, the deliverable and the next step are clear, and on Enterprise our team builds and delivers the whole server for you.",
  },
  {
    key: "q24",
    category: "refunds",
    q: "What do I actually get?",
    a: "A build roadmap for your server, reviews of your real setup, direct answers from the Quasar team, and 150+ step-by-step guides in build order.\n\nBy plan: Builder is the guides, the Dev Help channel, and the member community. Elite adds your kickoff roadmap within 48 hours, private tickets answered under 24h Mon-Fri, quarterly roadmap refreshes, and monthly live sessions. Enterprise is our team building the whole server for you, with 30 days of operator support after handoff.",
  },
  {
    key: "q10",
    category: "refunds",
    q: "Do you guarantee income or players?",
    a: "No. Anyone in FiveM who guarantees income or players is lying to you. We guarantee delivery: access, clearer direction, and support inside the plan you bought.\n\nRevenue depends on your offer, your audience, your follow-through, and Tebex/Cfx compliance. Player numbers depend on niche, marketing, retention, and luck. Those variables are yours, not ours.",
  },
];


/**
 * (2026-07-26) FAQ_LD, PRICING_FAQ_ITEMS, PRICING_FAQ_FOR_LD and HOME_FAQ_LD
 * were deleted from this file. All four were already dead: the pricing FAQ
 * block that rendered PRICING_FAQ_ITEMS was removed on 2026-07-25, and
 * LandingPage builds its FAQPage JSON-LD from the RESOLVED translations
 * (LandingPage.tsx:163) rather than from raw English, so the *_LD exports had
 * no consumers left. Only comment references survived, which is why they went
 * unnoticed.
 *
 * They were also a live hazard, not just clutter: emitting JSON-LD from raw
 * English while the visible copy renders Spanish is precisely the schema/copy
 * mismatch the multilingual work exists to prevent. Deleted rather than
 * commented out.
 *
 * FAQ_ITEMS above stays: it is the structure (key + category + order) that
 * FAQSection and LandingPage iterate. Its q/a fields are English fallbacks
 * pending the P9 move into the faq.items / faq.answers namespaces.
 */

