// Entrepreneur track — turning scripts into revenue. Consumed via courses.ts.
// Facts per CLOUD-DESIGN-PROMPT.md §4 (Cfx.re Marketplace launched 2026-01-12).

import type { LessonContent } from "./types.js";

export const SELLING_FIVEM_LESSONS: LessonContent[] = [
  {
    title: "Package a Script for Sale",
    position: 0,
    contentType: "text",
    blocks: [
      { id: "sell1-h1", type: "heading", data: { text: "What buyers actually pay for" } },
      {
        id: "sell1-intro",
        type: "text",
        data: {
          content:
            "<p>A sellable script is more than working code. Buyers pay for something they can install in five minutes, configure without reading the source, and get help with when it breaks. Package for the buyer, not for yourself.</p>",
        },
      },
      { id: "sell1-h2", type: "heading", data: { text: "The minimum sellable package" } },
      {
        id: "sell1-list",
        type: "text",
        data: {
          content:
            "<ul><li>A clean <code>config.lua</code> for every setting a buyer would reasonably change</li><li>A <code>README</code> with install steps, dependencies, and exports</li><li>A real <code>version</code> in <code>fxmanifest.lua</code> and a changelog</li><li>Dependencies listed explicitly (framework, oxmysql, etc.)</li></ul>",
        },
      },
      { id: "sell1-h3", type: "heading", data: { text: "Protecting your code" } },
      {
        id: "sell1-escrow",
        type: "text",
        data: {
          content:
            "<p>FiveM's <strong>asset escrow</strong> lets you ship a resource where the core logic is encrypted but <code>config.lua</code> and other declared files stay open for buyers to edit. You tie a resource to your Cfx.re account and list which files remain editable — buyers get a configurable product, you keep the source protected.</p>",
        },
      },
      {
        id: "sell1-warn",
        type: "callout",
        data: {
          style: "warning",
          title: "Don't escrow what buyers must edit",
          content:
            "<p>Forgetting to leave <code>config.lua</code> open is the most common support complaint on day one. Declare every file a buyer needs to touch as editable before you publish.</p>",
        },
      },
    ],
  },
  {
    title: "Tebex vs the Cfx.re Marketplace",
    position: 1,
    contentType: "text",
    blocks: [
      { id: "sell2-h1", type: "heading", data: { text: "Two storefronts, different jobs" } },
      {
        id: "sell2-intro",
        type: "text",
        data: {
          content:
            "<p>You have two main ways to sell. They aren't either/or — most established sellers use both.</p>",
        },
      },
      { id: "sell2-h2", type: "heading", data: { text: "Tebex webstore — your own shop" } },
      {
        id: "sell2-tebex",
        type: "text",
        data: {
          content:
            "<p><strong>Tebex</strong> is the long-standing way to run your own branded store: your domain, your pricing, your bundles and coupons. It handles checkout, tax, and payouts. You own the storefront and the customer relationship, but you also own all the marketing — nobody discovers you by accident.</p>",
        },
      },
      { id: "sell2-h3", type: "heading", data: { text: "Cfx.re Marketplace — official discovery" } },
      {
        id: "sell2-cfx",
        type: "text",
        data: {
          content:
            "<p>The <strong>Cfx.re Marketplace</strong> (marketplace.cfx.re) launched <strong>January 12, 2026</strong> as the official storefront for FiveM scripts and maps. It runs on Tebex infrastructure but adds first-party discovery and requires an <strong>application / vetting</strong> step to list. The upside is built-in traffic from inside the FiveM ecosystem; the trade-off is review and platform rules.</p>",
        },
      },
      {
        id: "sell2-summary",
        type: "callout",
        data: {
          style: "summary",
          title: "Which to use",
          content:
            "<p>List on the <strong>Cfx.re Marketplace</strong> for discovery and trust, and run a <strong>Tebex webstore</strong> for bundles, your brand, and direct repeat customers. Start with one, expand to both as your catalog grows.</p>",
        },
      },
    ],
  },
  {
    title: "Pricing & Launch",
    position: 2,
    contentType: "text",
    blocks: [
      { id: "sell3-h1", type: "heading", data: { text: "Pricing without guessing" } },
      {
        id: "sell3-intro",
        type: "text",
        data: {
          content:
            "<p>Price against comparable scripts in your category, then position by quality and support — not by being the cheapest. A race to the bottom attracts the buyers who chargeback the most. Anchor on the value (time saved, revenue enabled), not your hours.</p>",
        },
      },
      { id: "sell3-h2", type: "heading", data: { text: "One-time vs recurring" } },
      {
        id: "sell3-models",
        type: "text",
        data: {
          content:
            "<ul><li><strong>One-time</strong> — simplest; buyer pays once, owns the version. Best for self-contained scripts.</li><li><strong>Subscription</strong> — recurring revenue for things you actively maintain (frameworks, large systems). Only commit if you'll ship updates and support.</li></ul>",
        },
      },
      { id: "sell3-h3", type: "heading", data: { text: "A launch that builds trust" } },
      {
        id: "sell3-launch",
        type: "text",
        data: {
          content:
            "<p>Ship with a demo video, clear screenshots, an honest feature list, and a visible changelog. Set support expectations up front (where, how fast). Buyers forgive bugs; they don't forgive silence.</p>",
        },
      },
      {
        id: "sell3-sop",
        type: "callout",
        data: {
          style: "sop",
          title: "Pre-launch checklist",
          content:
            "<ul><li>Escrow set, with <code>config.lua</code> left editable</li><li>README, dependencies, and changelog written</li><li>Demo video + screenshots that match the current build</li><li>Price set against comparables, model chosen (one-time / sub)</li><li>Support channel listed with a realistic response time</li></ul>",
        },
      },
    ],
  },
];

