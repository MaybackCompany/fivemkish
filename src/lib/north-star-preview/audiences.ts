import type { NorthStarAudience } from "@/lib/north-star-preview/config";

export interface NorthStarVisualItem {
  readonly label: string;
  readonly detail: string;
  readonly value?: string;
}

export interface NorthStarAudiencePreview {
  readonly id: NorthStarAudience;
  readonly slug: "server-owners" | "developers" | "tebex-stores";
  readonly label: string;
  readonly navCta: string;
  readonly eyebrow: string;
  readonly headline: string;
  readonly subheadline: string;
  readonly sampleDataLabel: string;
  readonly evidencePlaceholder: Readonly<{
    title: string;
    body: string;
    requiredBeforePromotion: readonly string[];
  }>;
  readonly recognition: readonly string[];
  readonly visibleOutcome: string;
  readonly visual: Readonly<{
    kind: "server-roadmap" | "creator-pipeline" | "store-scorecard";
    title: string;
    intro: string;
    items: readonly NorthStarVisualItem[];
  }>;
  readonly sampleDeliverable: Readonly<{
    title: string;
    description: string;
    fields: readonly string[];
  }>;
  readonly proposedPath: readonly string[];
  readonly fiveMCoachRole: readonly string[];
  readonly customerRole: readonly string[];
  readonly boundaries: readonly string[];
  readonly faq: readonly Readonly<{ question: string; answer: string }>[];
}

export const NORTH_STAR_AUDIENCE_PREVIEWS = [
  {
    id: "server",
    slug: "server-owners",
    label: "Server Owners",
    navCta: "Preview my server path",
    eyebrow: "North-star candidate for FiveM server owners",
    headline:
      "Launch a stable FiveM server without wasting months on the wrong framework, scripts, or freelancers.",
    subheadline:
      "The proposed route diagnoses the current state, narrows the stack, orders the build, and makes the required help level explicit before more money is spent.",
    sampleDataLabel:
      "Illustrative preview only. The roadmap below uses sample project data and no customer, Quasar, or payment information.",
    evidencePlaceholder: {
      title: "Evidence slot awaiting approval",
      body:
        "No review count or outcome metric is shown. Promotion requires route-relevant evidence and the Phase-1 X-Ray report.",
      requiredBeforePromotion: [
        "Documented X-Ray reach and conversion",
        "At least one on-time delivery with measured delivery cost",
        "Approved server-owner artifact or testimonial",
      ],
    },
    recognition: [
      "You have an idea but no reliable build order.",
      "Framework, hosting, script, and dependency choices keep colliding.",
      "You have already bought work that does not fit together.",
      "You want an honest scope before hiring or buying more.",
    ],
    visibleOutcome:
      "A defined server build with a chosen stack, reduced scope, ordered milestones, and a launch gate the owner can inspect.",
    visual: {
      kind: "server-roadmap",
      title: "Illustrative server roadmap",
      intro:
        "A connected six-gate route replaces a pile of unrelated scripts and tasks.",
      items: [
        { label: "01", detail: "Diagnose the current state, objective, budget, and inherited risks." },
        { label: "02", detail: "Choose a framework and infrastructure hypothesis." },
        { label: "03", detail: "Remove scope that does not support the first launch." },
        { label: "04", detail: "Build the foundation in dependency order." },
        { label: "05", detail: "Test stability, permissions, and compatibility." },
        { label: "06", detail: "Pass a written launch gate before promotion." },
      ],
    },
    sampleDeliverable: {
      title: "Sample Server X-Ray summary",
      description:
        "This is a sample document shape, not a delivered customer report.",
      fields: [
        "Main constraint: incompatible dependency plan",
        "Next three actions: freeze stack, remove duplicate systems, test one clean baseline",
        "30-day order: foundation, compatibility, launch gate",
        "Definition of done: documented test pass on the selected stack",
      ],
    },
    proposedPath: [
      "Server Checkup",
      "Server X-Ray",
      "Lab or Elite Server Builder",
      "Qualified implementation review",
    ],
    fiveMCoachRole: [
      "Diagnose direction and sequence",
      "Review the selected milestones",
      "State whether guidance or scoped implementation is proposed",
    ],
    customerRole: [
      "Provide truthful project, budget, and ownership information",
      "Complete agreed actions and testing",
      "Own the community, staffing, and operating decisions",
    ],
    boundaries: [
      "No player-count promise",
      "No unlimited development or emergency support",
      "No pirated or unauthorized resources",
      "No promise to operate the community indefinitely",
    ],
    faq: [
      {
        question: "Is implementation included?",
        answer:
          "Not by default. The candidate route separates diagnosis, independent execution, guided coaching, and scoped implementation.",
      },
      {
        question: "Does the route guarantee players?",
        answer:
          "No. It proposes a clearer technical and operating build, never a player-count result.",
      },
      {
        question: "Which framework will be recommended?",
        answer:
          "No universal framework is assumed. A recommendation would depend on the project, team, dependencies, and maintenance capacity.",
      },
    ],
  },
  {
    id: "developer",
    slug: "developers",
    label: "FiveM Developers",
    navCta: "Preview my creator path",
    eyebrow: "North-star candidate for FiveM product creators",
    headline:
      "Build and ship a release-ready FiveM resource, not another unfinished tutorial project.",
    subheadline:
      "The proposed route teaches through one complete script, map, or MLO with a specification, reviews, compatibility testing, documentation, and release preparation.",
    sampleDataLabel:
      "Illustrative preview only. The release pipeline and product brief contain sample data, not customer code or store information.",
    evidencePlaceholder: {
      title: "Creator evidence slot awaiting approval",
      body:
        "No sales, employment, marketplace, or partnership claim is shown. Promotion requires approved teaching and shipped-product evidence.",
      requiredBeforePromotion: [
        "Approved instructor or private-class evidence",
        "A release-ready artifact that can be shown safely",
        "Phase-1 buyer-type evidence supporting this route's priority",
      ],
    },
    recognition: [
      "You can follow code but struggle to finish a complete resource.",
      "Projects expand before the first stable version is tested.",
      "Documentation, compatibility, and release work happen too late.",
      "You want feedback on a real product, not isolated syntax drills.",
    ],
    visibleOutcome:
      "One documented, tested, demonstrable FiveM resource and a repeatable approach for scoping the next one.",
    visual: {
      kind: "creator-pipeline",
      title: "Illustrative release pipeline",
      intro:
        "Each gate produces an artifact that the next gate can inspect.",
      items: [
        { label: "Idea", detail: "Choose one buyer problem and one visible result." },
        { label: "Specification", detail: "Write scope, dependencies, exclusions, and acceptance criteria." },
        { label: "Build", detail: "Complete the smallest coherent product version." },
        { label: "Test", detail: "Run compatibility, permissions, restart, and failure-path checks." },
        { label: "Document", detail: "Write installation, configuration, support, and update guidance." },
        { label: "Demo", detail: "Show the promised result and the real setup conditions." },
        { label: "Release", detail: "Package the files and complete a release checklist." },
      ],
    },
    sampleDeliverable: {
      title: "Sample creator product brief",
      description:
        "This sample shows the decision structure without exposing real code or a live product.",
      fields: [
        "User problem: staff need one clear impound workflow",
        "First-version scope: store, retrieve, permissions, and audit log",
        "Compatibility hypothesis: one framework and one inventory adapter",
        "Release gate: clean restart, documented install, and recorded demo",
      ],
    },
    proposedPath: [
      "Creator Checkup",
      "Creator X-Ray",
      "Creator Lab",
      "Elite Resource Creator",
    ],
    fiveMCoachRole: [
      "Help select and scope one product",
      "Review direction, QA, documentation, and major milestones",
      "Make release requirements explicit",
    ],
    customerRole: [
      "Write and own the work they are learning to create",
      "Complete tests and documentation",
      "Respect licenses, platform rules, and support commitments",
    ],
    boundaries: [
      "No sales or income promise",
      "No employment or marketplace-acceptance promise",
      "No guaranteed partnership or store placement",
      "Existing sellers should be evaluated for the Tebex Store route",
    ],
    faq: [
      {
        question: "Is this a general course library?",
        answer:
          "The candidate is organized around completing one project. Courses would support the current milestone rather than act as the main promise.",
      },
      {
        question: "Will an instructor write the product?",
        answer:
          "Not in the learning or coaching hypotheses. Scoped implementation would be a separate, explicitly reviewed service.",
      },
      {
        question: "Does completion guarantee sales?",
        answer:
          "No. The proposed outcome is a release-ready resource and clearer product process, not commercial performance.",
      },
    ],
  },
  {
    id: "store",
    slug: "tebex-stores",
    label: "Tebex Stores",
    navCta: "Preview my store path",
    eyebrow: "North-star candidate for existing Tebex creators",
    headline:
      "Turn a Tebex catalogue into a more disciplined product operation.",
    subheadline:
      "The proposed route helps decide what to improve, what to stop supporting, and what to build next through catalogue, launch, and operating reviews.",
    sampleDataLabel:
      "Illustrative preview only. Every score below is invented test data and does not describe a customer or Quasar Store.",
    evidencePlaceholder: {
      title: "Commercial evidence slot awaiting approval",
      body:
        "No store revenue, catalogue, customer, or Quasar metric is loaded. Promotion requires permissioned and route-relevant evidence.",
      requiredBeforePromotion: [
        "Approved catalogue or launch artifact",
        "Permission for every commercial proof point",
        "Buyer and upsell evidence from the Phase-1 review",
      ],
    },
    recognition: [
      "The catalogue has products but no clear next-product rule.",
      "Legacy support consumes time without an explicit keep, fix, or retire decision.",
      "Listings, demos, pricing, and release steps vary by product.",
      "The team needs senior judgment more than beginner lessons.",
    ],
    visibleOutcome:
      "One evidence-backed catalogue, product, or launch decision with an owner, sequence, and review date.",
    visual: {
      kind: "store-scorecard",
      title: "Illustrative store opportunity score",
      intro:
        "Sample scores demonstrate the decision object. They are not measurements from a real store.",
      items: [
        { label: "Product opportunity", value: "Sample 68/100", detail: "Demand evidence exists, but the buyer and use case need narrowing." },
        { label: "Catalogue clarity", value: "Sample 54/100", detail: "Overlapping products make the recommended starting point unclear." },
        { label: "Listing quality", value: "Sample 72/100", detail: "Compatibility is visible; proof and exclusions need a standard." },
        { label: "Pricing", value: "Sample 61/100", detail: "Packaging needs a clearer fence between entry and premium products." },
        { label: "Demo quality", value: "Sample 47/100", detail: "The current sample does not yet show the result end to end." },
        { label: "Support burden", value: "Sample 39/100", detail: "Two legacy products create most repeated support work." },
        { label: "Release process", value: "Sample 58/100", detail: "QA exists but is not a reusable written gate." },
        { label: "Enhanced readiness", value: "Sample: review needed", detail: "Compatibility claims require current technical verification." },
      ],
    },
    sampleDeliverable: {
      title: "Sample store decision brief",
      description:
        "The example is intentionally fictional and contains no real catalogue or financial data.",
      fields: [
        "Constraint: catalogue overlap hides the strongest entry product",
        "Decision: consolidate two listings before building the next product",
        "30-day sequence: support analysis, catalogue edit, demo standard, launch review",
        "Review signal: fewer repeated pre-sale questions and one clear next action",
      ],
    },
    proposedPath: [
      "Store Opportunity Score",
      "Store X-Ray or Enhanced Audit",
      "Elite Tebex Creator",
      "VIP Store Council or qualified implementation",
    ],
    fiveMCoachRole: [
      "Review product, catalogue, launch, and operating decisions",
      "Make risks and tradeoffs explicit",
      "Define an executable decision sequence",
    ],
    customerRole: [
      "Provide relevant product and operating information",
      "Assign people who can execute decisions",
      "Own pricing, support, release, and commercial outcomes",
    ],
    boundaries: [
      "Requires a product, catalogue, store, or demonstrated creation capability",
      "No sales, revenue, or marketplace result is promised",
      "VIP remains qualification-based",
      "Implementation requires separate written scope and acceptance criteria",
    ],
    faq: [
      {
        question: "Is this beginner development education?",
        answer:
          "No. The candidate assumes an existing product operation or demonstrated capability and focuses on decisions and execution.",
      },
      {
        question: "Are the scorecard numbers real?",
        answer:
          "No. Every displayed score is explicitly illustrative test data for evaluating the interface.",
      },
      {
        question: "Does VIP include implementation?",
        answer:
          "Not in the hypothesis. VIP covers senior judgment and accountability. Implementation would require its own reviewed scope.",
      },
    ],
  },
] as const satisfies readonly NorthStarAudiencePreview[];

export function northStarAudience(
  id: NorthStarAudience,
): NorthStarAudiencePreview {
  const audience = NORTH_STAR_AUDIENCE_PREVIEWS.find((item) => item.id === id);
  if (!audience) throw new Error(`Missing north-star audience preview: ${id}`);
  return audience;
}

