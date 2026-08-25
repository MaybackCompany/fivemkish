"use client";

/* ===== WebMCP provider (Agentic Browsing) =====
   Exposes a small set of READ-ONLY tools to AI agents browsing the page via the
   W3C WebMCP origin-trial API (navigator.modelContext, Chrome 149+). Each tool
   maps to a real, safe site action — answer "what is this / what does it cost /
   how do I get help" and hand back the canonical URL the agent (or its user)
   should open. No mutations, no auth, no PII. Fully feature-detected: a no-op
   everywhere the API is absent, so it never affects normal visitors.

   Spec: registerTool({ name, description, inputSchema, execute, annotations }).
   execute returns the MCP-standard { content: [{ type: "text", text }] } shape
   for maximum agent compatibility. */

import { useEffect } from "react";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";

const SITE = "https://fivemcoach.com";

type McpText = { content: Array<{ type: "text"; text: string }> };
const text = (t: string): McpText => ({ content: [{ type: "text", text: t.trim() }] });

interface McpTool {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<McpText>;
  annotations?: { readOnlyHint?: boolean };
}

const EMPTY_SCHEMA = { type: "object", properties: {} } as const;

function planLine(id: "membership" | "vip"): string {
  const plan = PUBLIC_PLAN_PAGES[id];
  return `${plan.publicName}: EUR ${(plan.price?.monthlyMinor ?? 0) / 100} monthly or EUR ${(plan.price?.annualMinor ?? 0) / 100} yearly`;
}

function planUrl(id: keyof typeof PUBLIC_PLAN_PAGES): string {
  return `${SITE}${PUBLIC_PLAN_PAGES[id].path}`;
}

const TOOLS: McpTool[] = [
  {
    name: "get_fivemcoach_offer",
    description:
      "Explain what FiveMCoach is, who it is for, and how its three support levels differ.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`
FiveMCoach, at ${SITE}, helps FiveM server owners, developers, Tebex sellers, and existing-server teams learn, decide, and build with practical resources and the level of support their project needs.
Offers: ${PUBLIC_PLAN_PAGES.membership.publicName} for self-directed work, ${PUBLIC_PLAN_PAGES.vip.publicName} for private guidance, and ${PUBLIC_PLAN_PAGES.enterprise.publicName} for qualified implementation under a written scope.
For server owners: ${SITE}/for/server-owners
For developers: ${SITE}/for/developers`),
  },
  {
    name: "get_pricing_plans",
    description:
      "List FiveMCoach plans, current canonical prices, boundaries, and plan URLs.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`
FiveMCoach plans:
- ${planLine("membership")}. Structured learning, practical resources, community, and standard support.
- ${planLine("vip")}. Private onboarding, a personal roadmap, recurring mentorship, and project reviews.
- ${PUBLIC_PLAN_PAGES.enterprise.publicName}: qualified implementation with price, responsibilities, timing, dependencies, and handoff agreed in writing before work begins.
${PUBLIC_PLAN_PAGES.membership.publicName}: ${planUrl("membership")}
${PUBLIC_PLAN_PAGES.vip.publicName}: ${planUrl("vip")}
${PUBLIC_PLAN_PAGES.enterprise.publicName}: ${planUrl("enterprise")}`),
  },
  {
    name: "check_enterprise_fit",
    description:
      "Get the qualification-first FiveMCoach Enterprise application link.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`Check Enterprise fit and submit a scoped application here: ${SITE}/apply?offer=enterprise`),
  },
  {
    name: "start_server_checkup",
    description:
      "Get the free answer-based planning heuristic for reviewing a FiveM server stack before buying more scripts.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`Use the free answer-based planning checkup here: ${SITE}/checkup`),
  },
  {
    name: "take_diagnostic_quiz",
    description:
      "Get the link to the diagnostic quiz that recommends the appropriate FiveMCoach path.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`Take the FiveMCoach diagnostic quiz here: ${SITE}/quiz`),
  },
];

export function WebMcpProvider() {
  useEffect(() => {
    // Feature-detect: SecureContext-only origin-trial API. No-op otherwise.
    const mc = (navigator as unknown as { modelContext?: {
      registerTool: (t: McpTool) => void;
      unregisterTool?: (name: string) => void;
    } }).modelContext;
    if (!mc?.registerTool) return;

    const registered: string[] = [];
    for (const tool of TOOLS) {
      try {
        mc.registerTool(tool);
        registered.push(tool.name);
      } catch {
        // InvalidStateError on duplicate (e.g. StrictMode double-mount): ignore.
      }
    }

    return () => {
      if (!mc.unregisterTool) return;
      for (const name of registered) {
        try {
          mc.unregisterTool(name);
        } catch {
          /* already gone */
        }
      }
    };
  }, []);

  return null;
}

export default WebMcpProvider;
