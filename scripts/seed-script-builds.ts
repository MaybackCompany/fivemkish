// Seed the Script Build add-on ladder (offer restructure 2026-07, see
// docs/growth/OFFER-FINAL-2026-07.md). Idempotent upserts by slug.
// Run: npx tsx --env-file=.env.production scripts/seed-script-builds.ts
//
// Three fixed sizes so a buyer can self-locate by example. Store charges the
// shown price via the existing dynamic PaymentIntent flow (localizedAddonMinor).
// Enterprise Custom's included dev budget draws from the same units, so the card
// can show the math honestly. No pathTag: Script Builds serve both server owners
// and developers.
//
// PRICING (2026-07-12 grill, docs/DECISIONS.md): the EUR display is LOCKED at
// 199.99 / 499.99 / 1199.99. Targets + the inverse-solved USD base both live in
// src/lib/script-build-prices.ts (shared with the /pricing Powerups grid) —
// never restate the numbers here.
//
// COPY (2026-07-12 grill): scope model replaces revision counts — one plan
// agreed at kickoff, we work until it is delivered; changes inside that scope
// are included. Source code is yours. 30-day post-delivery bugfix window kept.

import { pathToFileURL } from "node:url";
import type { PrismaClient } from "../src/generated/prisma/client";
import {
  SCRIPT_BUILD_EUR_TARGET_MINOR,
  scriptBuildUsdBaseMinor,
  type ScriptBuildSize,
} from "../src/lib/script-build-prices";

interface ScriptBuild {
  slug: string;
  title: string;
  size: ScriptBuildSize; // prices resolve via src/lib/script-build-prices.ts
  outcomePromise: string;
  description: string;
}

export const SCRIPT_BUILDS: ScriptBuild[] = [
  {
    slug: "script-build-small",
    title: "Script Build - Small",
    size: "small",
    outcomePromise: "One focused feature, built to spec, in 3-5 days",
    description:
      "One focused feature built for your server, for example a custom /command with UI, a job interaction, or a Discord webhook bridge. We agree the scope in your ticket and work until it is delivered, in 3-5 days. Changes inside the agreed scope are included, the source code is yours, and there is a 30-day free bugfix window after handover.",
  },
  {
    slug: "script-build-medium",
    title: "Script Build - Medium",
    size: "medium",
    outcomePromise: "A mid-size system built to spec, in 7-10 days",
    description:
      "A mid-size system built for your server, for example a housing rental system, a custom job with progression, or a mini-game loop. We agree the scope in your ticket and work until it is delivered, in 7-10 days. Changes inside the agreed scope are included, the source code is yours, and there is a 30-day free bugfix window. This is the unit Enterprise Custom's development budget draws from.",
  },
  {
    slug: "script-build-large",
    title: "Script Build - Large",
    size: "large",
    outcomePromise: "A full custom system, built to spec, in 14-21 days",
    description:
      "A full custom system built for your server, for example a gang war framework, a full economy loop, or a multi-stage heist system. We agree the scope in your ticket and work until it is delivered, in 14-21 days. Changes inside the agreed scope are included, the source code is yours, and there is a 30-day free bugfix window. Not sure which size fits? Book a call and we scope it together.",
  },
];

export async function seedScriptBuilds(client: PrismaClient) {
  for (const p of SCRIPT_BUILDS) {
    const eurTargetMinor = SCRIPT_BUILD_EUR_TARGET_MINOR[p.size];
    const usdBaseMinor = scriptBuildUsdBaseMinor(p.size);
    await client.product.upsert({
      where: { slug: p.slug },
      create: {
        slug: p.slug,
        title: p.title,
        price: usdBaseMinor,
        powerUpCategory: "build",
        outcomePromise: p.outcomePromise,
        description: p.description,
        type: "service",
        deliveryType: "manual",
        deliveryChannel: "ticket",
        membershipRequired: false,
        isActive: false,
        sortOrder: 40,
        ticketInstructions:
          "Describe the script you want built: what it does, which framework (QBCore, Qbox, ESX), and any references. We reply in this ticket within one business day to scope it and confirm the timeline.",
      },
      update: {
        price: usdBaseMinor,
        powerUpCategory: "build",
        outcomePromise: p.outcomePromise,
        description: p.description,
        isActive: false,
      },
    });
    console.log(`upserted: ${p.slug} -> €${(eurTargetMinor / 100).toFixed(2)} (usd base $${(usdBaseMinor / 100).toFixed(2)})`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  import("../src/lib/db")
    .then(async ({ db }) => {
      await seedScriptBuilds(db);
      await db.$disconnect();
    })
    .catch((error) => { console.error(error); process.exit(1); });
}
