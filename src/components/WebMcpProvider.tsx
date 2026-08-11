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

const SITE = "https://fivemcoach.com";
const CAL = "https://cal.com/kishi/fivemaudit";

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

const TOOLS: McpTool[] = [
  {
    name: "get_fivemcoach_offer",
    description:
      "Explain what FiveM Coach (formerly FiveM Coach by Quasar) is and who it is for. Returns the core offer: coaching, server audits, and done-for-you FiveM server builds from the team behind Quasar Store (a leading FiveM script marketplace).",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`
FiveM Coach (formerly FiveM Coach by Quasar), at ${SITE}, helps FiveM server owners and developers diagnose broken stacks, pick the right framework and scripts, and ship production-ready servers. Run by the team behind Quasar Store (60,000+ scripts sold, 2,000+ servers launched, 6x Tebex Legends).
Offers: (1) structured coaching/training, (2) live server audits, (3) done-with-you and done-for-you builds.
Start here: ${SITE}/start-here · Compare to YouTube/Udemy/freelancers: ${SITE}/compare`),
  },
  {
    name: "get_pricing_plans",
    description:
      "List FiveM Coach membership tiers (Builder, Elite, Enterprise) and what each includes. Returns the pricing page URL for current live amounts and billing options.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`
FiveM Coach tiers:
- Builder — structured training, guidance, and code review for developers and owners getting to launch.
- Elite — deeper hands-on guidance and faster support for serious server owners.
- Enterprise — scoped done-for-you development hours and a dedicated build path.
Current pricing and billing (monthly/lifetime, currency): ${SITE}/#pricing`),
  },
  {
    name: "book_intro_call",
    description:
      "Get the link to book a free FiveM server intro/audit call with the FiveM Coach team. Returns the scheduling URL the user should open to pick a time.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`Book a free FiveM audit/intro call here: ${CAL}`),
  },
  {
    name: "start_server_checkup",
    description:
      "Get the link to the free FiveM server checkup — a quick diagnostic that flags what is broken or missing in a server stack before buying more scripts.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`Run the free FiveM server checkup here: ${SITE}/checkup`),
  },
  {
    name: "take_diagnostic_quiz",
    description:
      "Get the link to the 60-second diagnostic quiz that recommends the right FiveM Coach path (coaching, audit, or done-for-you) based on where the server is stuck.",
    inputSchema: EMPTY_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () =>
      text(`Take the 60-second diagnostic quiz here: ${SITE}/quiz`),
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

