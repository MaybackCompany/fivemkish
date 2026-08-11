import { formatMinorUnits } from "@/lib/pricing-matrix";
import { XRAY_EUR_TARGET_MINOR, XRAY_SLA_DAYS } from "@/lib/xray-slots";

/**
 * Content for the protected Server Owner landing experiment.
 *
 * This is an internal prototype snapshot. It reuses the approved EUR reference
 * price and SLA constants but imports no product, billing, database,
 * entitlement, or customer modules. Phase 1B must resolve localized price,
 * availability, checkout, and guarantees from production seams after explicit
 * owner approval.
 */
export const SERVER_OWNER_EXPERIMENT = {
  approval: "internal-prototype",
  lastUpdated: "2026-08-11",
  audience: "FiveM server owners",
  problem: "I do not know what to build, fix, or prioritize next.",
  mechanism: "Diagnosis followed by a prioritized written plan.",
  eyebrow: "For FiveM server owners who are done guessing",
  headline: "Stop guessing what to build, fix, or prioritize next.",
  subheadline:
    "FiveMCoach reads your server by hand, identifies the constraint, and gives you a written order of work before you buy more scripts or hire more people.",
  primaryCta: "Get my Server X-Ray",
  secondaryCtas: [] as const,
  previewAction: {
    kind: "preview-only",
    connected: false,
  },
  offer: {
    name: "Server X-Ray",
    status: "current-production-snapshot",
    price: formatMinorUnits(XRAY_EUR_TARGET_MINOR, "EUR"),
    cadence: "one-time payment",
    delivery: `Within ${XRAY_SLA_DAYS} days after required access and information arrive`,
    remedy:
      "If delivery is late, FiveMCoach keeps working at no extra cost until it is delivered.",
    snapshotDate: "2026-08-11",
    sourceOfTruth:
      "Approved EUR reference shown. The live storefront remains authoritative for visitor currency, availability, price, and checkout terms.",
  },
  recognition: [
    "Your scripts work alone but fight each other in the full stack.",
    "Every freelancer recommends a different fix, framework, or rebuild.",
    "You keep buying resources without knowing which constraint matters first.",
    "The server is almost ready, but nobody can define what ready means.",
  ],
  deliverables: [
    {
      title: "A diagnosis",
      body: "The main technical or operating constraint, supported by what we observed.",
    },
    {
      title: "A prioritized plan",
      body: "The next actions in order, with rough effort and a clear definition of done.",
    },
    {
      title: "A help decision",
      body: "What you can do yourself, what needs guidance, and what should be scoped separately.",
    },
  ],
  requirements: [
    "Server access through the game panel or txAdmin",
    "The current resource list",
    "The problem worrying you most",
  ],
  notIncluded: [
    "Implementation of the recommended fixes",
    "Ongoing monitoring or emergency support",
    "A player-count, revenue, or launch-success promise",
  ],
  process: [
    {
      step: "01",
      title: "Send the current state",
      body: "Access, resource list, and the one problem you most need resolved.",
    },
    {
      step: "02",
      title: "We inspect the stack",
      body: "A human review across performance, resource layout, configuration, and security.",
    },
    {
      step: "03",
      title: "You get the order of work",
      body: "A written report that says what to fix first, why it matters, and what done means.",
    },
  ],
  fit: {
    good: [
      "You have a live server or an active build we can inspect.",
      "You can provide access and a current resource list.",
      "You want a decision before spending more money.",
    ],
    wrong: [
      "You need emergency incident response right now.",
      "You want the fixes implemented inside the audit price.",
      "You do not yet have a server or active project to inspect.",
    ],
  },
  artifact: {
    label: "Fictional sample Server X-Ray",
    server: "Project Meridian (fictional)",
    reportId: "FCMC-SAMPLE-017",
    notice:
      "Illustrative test data only. This report contains no customer, Quasar, payment, or production server information.",
    summary:
      "The first launch is blocked by stack consistency, not by a shortage of features. Freeze purchases, establish one clean baseline, and verify the launch gate before adding new systems.",
    health: [
      { label: "Stack consistency", value: "Needs attention", tone: "critical" },
      { label: "Performance baseline", value: "Incomplete", tone: "warning" },
      { label: "Launch readiness", value: "Not verified", tone: "warning" },
      { label: "Scope control", value: "Recoverable", tone: "stable" },
    ],
    findings: [
      {
        priority: "P1",
        title: "Two inventory bridges own the same item events",
        evidence:
          "Sample observation: both adapters register add, remove, and use-item handlers during startup.",
        consequence:
          "Items can duplicate or disappear because two systems write competing state.",
      },
      {
        priority: "P2",
        title: "Dependent resources start before database health is confirmed",
        evidence:
          "Sample observation: three resources initialize before the connection check reports ready.",
        consequence:
          "A restart can look successful while persistence-dependent features are already failing.",
      },
      {
        priority: "P3",
        title: "The launch gate is not written down",
        evidence:
          "Sample observation: no repeatable pass or fail record covers restart, permissions, and load rehearsal.",
        consequence:
          "The team cannot tell whether a change made the server safer or merely different.",
      },
    ],
    priorities: [
      {
        order: "First",
        action: "Freeze the stack and capture one clean boot baseline.",
        owner: "Server owner + lead developer",
        effort: "Half day",
        done: "One approved resource list and a restart log with no unresolved dependency errors.",
      },
      {
        order: "Next",
        action: "Choose one inventory bridge and remove the duplicate event ownership.",
        owner: "Lead developer",
        effort: "1-2 days",
        done: "Add, remove, purchase, drop, and restart tests pass on the clean baseline.",
      },
      {
        order: "Then",
        action: "Run the written launch gate before adding another feature.",
        owner: "Server owner",
        effort: "Half day",
        done: "Restart, permissions, persistence, and 20-player rehearsal each have a recorded result.",
      },
    ],
  },
  faq: [
    {
      question: "Will you fix the problems in the X-Ray?",
      answer:
        "No. The X-Ray is the diagnosis and prioritized written plan. Any implementation is scoped and booked separately, so the audit cannot turn into unlimited development work.",
    },
    {
      question: `When does the ${XRAY_SLA_DAYS}-day clock start?`,
      answer:
        "When we have server access, the current resource list, and the problem worrying you most. Before those arrive, there is nothing complete to inspect.",
    },
    {
      question: "What if my server is not built yet?",
      answer:
        "The X-Ray needs a live server or active build. If there is nothing to inspect yet, the current free Server Checkup is the better entry point.",
    },
  ],
} as const;

export type ServerOwnerExperiment = typeof SERVER_OWNER_EXPERIMENT;

