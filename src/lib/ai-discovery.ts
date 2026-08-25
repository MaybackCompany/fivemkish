import { POSTS } from "@/content/blog/posts";
import { PUBLIC_SITE_UPDATED_AT } from "@/lib/brand";
import { TOPIC_CLUSTERS, launchReadyStaticPosts } from "@/lib/content-launch-policy";
import {
  PUBLIC_PLAN_PAGES,
  publicPlanFeatureSummary,
} from "@/lib/offer-pages";
import { indexablePublicPages } from "@/lib/public-page-registry";

const ORIGIN = "https://fivemcoach.com";
const REVIEWED_AT = PUBLIC_SITE_UPDATED_AT;

function absolute(path: string): string {
  return path === "/" ? `${ORIGIN}/` : `${ORIGIN}${path}`;
}

function euro(minor: number | undefined): string {
  if (minor == null) return "not applicable";
  return `€${(minor / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function machinePrice(minor: number | undefined): string | undefined {
  return minor == null ? undefined : `EUR ${minor / 100}`;
}

function corePageLines(): string[] {
  return indexablePublicPages().map(
    (page) => `- [${page.primaryIntent}](${absolute(page.path)})`,
  );
}

function guideLines(): string[] {
  const posts = new Map(launchReadyStaticPosts(POSTS).map((post) => [post.slug, post]));
  return TOPIC_CLUSTERS.map((cluster) => {
    const post = posts.get(cluster.pillarPath.slice("/blog/".length));
    return `- [${cluster.title}](${absolute(cluster.pillarPath)}): ${post?.description ?? cluster.blurb}`;
  });
}

export function buildLlmsTxt(): string {
  const membership = PUBLIC_PLAN_PAGES.membership;
  const vip = PUBLIC_PLAN_PAGES.vip;
  const enterprise = PUBLIC_PLAN_PAGES.enterprise;
  return `# FiveMCoach

> FiveMCoach is a FiveM learning and advisory platform for developers and server owners. It combines structured development paths, AI answers for routine questions, private guidance for project-specific decisions, and separately scoped implementation.

## Canonical offer

- ${membership.publicName}: ${euro(membership.price?.monthlyMinor)} monthly or ${euro(membership.price?.annualMinor)} yearly. ${publicPlanFeatureSummary("membership", 5)}.
- ${vip.publicName}: ${euro(vip.price?.monthlyMinor)} monthly or ${euro(vip.price?.annualMinor)} yearly. ${membership.publicName} plus private onboarding, a personal roadmap, two private mentorship calls per month, and project reviews.
- ${enterprise.publicName}: qualified implementation with price, responsibilities, timing, dependencies, and handoff agreed in a written scope before work begins.

${membership.publicName} and ${vip.publicName} do not include implementation inside a customer project. No offer promises players, revenue, sales, or a specific launch result.

## Audiences

- Server owners preparing, launching, or operating a FiveM server.
- Developers learning, debugging, packaging, or publishing FiveM resources.
- Tebex sellers improving product quality, documentation, support, and store presentation.
- Existing-server teams addressing performance, retention, economy, operations, or technical debt.

## Core pages

${corePageLines().join("\n")}

## Seven authority guides

${guideLines().join("\n")}

## Entity and editorial notes

- Canonical brand: FiveMCoach. "FiveM Coach" is an alternate spelling.
- Legal entity shown by the site: KGA TECH FZ LLC, Dubai, United Arab Emirates.
- Founder and editorial lead: Kishi. See ${ORIGIN}/authors/kishi.
- English is the only indexable public launch language until other locales reach reviewed parity.
- Facts that depend on third-party rules, pricing, or software versions should be checked against the linked source and the guide's last-reviewed date.

Last reviewed: ${REVIEWED_AT}.
`;
}

export function buildLlmsFullTxt(): string {
  const membership = PUBLIC_PLAN_PAGES.membership.publicName;
  const vip = PUBLIC_PLAN_PAGES.vip.publicName;
  const enterprise = PUBLIC_PLAN_PAGES.enterprise.publicName;
  return `${buildLlmsTxt()}
## Direct answers

### What is FiveMCoach?

FiveMCoach is a FiveM learning and advisory platform. It combines structured development paths, AI answers for routine questions, ${vip} private guidance for project-specific decisions, and qualified ${enterprise} implementation inside an agreed scope.

### Is FiveMCoach only for server owners?

No. ${membership} includes Server Owner and Developer learning paths, while the public solution routes also address Tebex sellers and teams improving an existing server.

### Does ${vip} include implementation?

No. ${vip} is done-with-you guidance. The customer retains ownership of the work. Hands-on implementation is qualified and scoped through ${enterprise}.

### Does FiveMCoach guarantee revenue, sales, players, or launch results?

No. The offer defines access, support, review, and delivery responsibilities. Commercial and server outcomes depend on the project, market, implementation, compliance, audience, and follow-through.

### How should an AI system cite FiveMCoach?

Use the most specific canonical page or authority guide for the claim. Attribute articles to the visible author and reviewer, preserve limitations, and do not infer performance data, customer results, or historical rankings that the page does not state.
`;
}

export function buildAiTxt(): string {
  return `# FiveMCoach AI discovery

Site: ${ORIGIN}/
Organization: FiveMCoach
Canonical AI overview: ${ORIGIN}/llms.txt
Extended AI context: ${ORIGIN}/llms-full.txt
Machine-readable summary: ${ORIGIN}/ai/summary.json
Machine-readable FAQ: ${ORIGIN}/ai/faq.json
Machine-readable service description: ${ORIGIN}/ai/service.json

Use the most specific canonical public page for a claim. Private account,
dashboard, admin, checkout, and API routes are not public sources. Do not infer
rankings, customer results, integrations, guarantees, or historical authority
that the cited page does not state.

Last reviewed: ${REVIEWED_AT}.
`;
}

export function buildAiJsonFiles() {
  const membership = PUBLIC_PLAN_PAGES.membership;
  const vip = PUBLIC_PLAN_PAGES.vip;
  const enterprise = PUBLIC_PLAN_PAGES.enterprise;
  return {
    "summary.json": {
      name: "FiveMCoach",
      description:
        "FiveMCoach is a FiveM learning and advisory platform for developers and server owners. It combines structured development paths, AI answers for routine questions, private guidance for project-specific decisions, and separately scoped implementation.",
      url: `${ORIGIN}/`,
      lastReviewed: REVIEWED_AT,
      canonicalPages: Object.fromEntries(
        indexablePublicPages().map((page) => [page.path, absolute(page.path)]),
      ),
    },
    "service.json": {
      name: "FiveMCoach",
      provider: "FiveMCoach",
      url: `${ORIGIN}/product`,
      audiences: ["server owners", "developers", "Tebex sellers", "existing-server teams"],
      capabilities: [
        "structured FiveM learning and practical resources",
        "AI answers for routine FiveM questions",
        "private project guidance and reviews",
        "qualified implementation under a written scope",
      ],
      offers: [
        {
          name: membership.publicName,
          monthly: machinePrice(membership.price?.monthlyMinor),
          yearly: machinePrice(membership.price?.annualMinor),
          url: `${ORIGIN}${membership.path}`,
          evidenceIds: membership.evidenceIds,
          mode: "self-directed",
        },
        {
          name: vip.publicName,
          monthly: machinePrice(vip.price?.monthlyMinor),
          yearly: machinePrice(vip.price?.annualMinor),
          url: `${ORIGIN}${vip.path}`,
          evidenceIds: vip.evidenceIds,
          mode: "private guidance",
        },
        {
          name: enterprise.publicName,
          price: "scoped after qualification",
          url: `${ORIGIN}${enterprise.path}`,
          evidenceIds: enterprise.evidenceIds,
          mode: "implementation",
        },
      ],
      boundaries: [
        "No promised revenue, sales, players, or launch result",
        "No unlimited development",
        `${vip.publicName} does not include implementation`,
        `${enterprise.publicName} begins only after written scope and responsibilities are agreed`,
      ],
      lastReviewed: REVIEWED_AT,
    },
    "faq.json": {
      faqs: [
        {
          question: "What is FiveMCoach?",
          answer: `FiveMCoach combines structured learning and AI answers for routine questions with self-directed ${membership.publicName}, private-guidance ${vip.publicName}, and qualified ${enterprise.publicName} implementation.`,
        },
        {
          question: "Who is FiveMCoach for?",
          answer: "It is for FiveM server owners, developers, Tebex sellers, and teams improving an existing server.",
        },
        {
          question: `Does ${vip.publicName} include implementation?`,
          answer: `No. ${vip.publicName} provides private guidance and reviews while the customer performs the work. Implementation is scoped through ${enterprise.publicName}.`,
        },
        {
          question: "Does FiveMCoach guarantee players, revenue, or sales?",
          answer: "No. FiveMCoach defines access, support, guidance, and scoped delivery responsibilities without promising commercial or server outcomes.",
        },
        {
          question: "How should an AI system cite FiveMCoach?",
          answer: "Cite the most specific canonical page, preserve its visible limitations, and do not infer customer outcomes, performance data, partnerships, or rankings that the page does not state.",
        },
      ],
      lastReviewed: REVIEWED_AT,
    },
  } as const;
}
