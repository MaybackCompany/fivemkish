// Create 4 demo login accounts to walk the customer journey by tier.
// Email + password login (no Discord needed), email pre-verified.
//   admin@demo.quasaracademy.dev      → admin role, permLevel 5
//   builder@demo.quasaracademy.dev    → Builder (pro)  tier, permLevel 2
//   elite@demo.quasaracademy.dev      → Elite          tier, permLevel 3
//   enterprise@demo.quasaracademy.dev → Enterprise     tier, permLevel 5
// All share the same password (printed below). Idempotent (upsert by email).
// Run: npx tsx --env-file=.env scripts/seed-demo-accounts.ts

import { db } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth-crypto";

const PASSWORD = "QuasarDemo!2026";
const DOMAIN = "demo.quasaracademy.dev";

interface DemoSpec {
  key: string;
  displayName: string;
  role: "admin" | "member";
  permissionLevel: number;
  /** SubscriptionTier slug to attach as an active sub, or null (admin) */
  tierSlug: "pro" | "elite" | "enterprise" | null;
}

const DEMOS: DemoSpec[] = [
  { key: "admin", displayName: "Demo Admin", role: "admin", permissionLevel: 5, tierSlug: null },
  { key: "builder", displayName: "Demo Builder", role: "member", permissionLevel: 2, tierSlug: "pro" },
  { key: "elite", displayName: "Demo Elite", role: "member", permissionLevel: 3, tierSlug: "elite" },
  { key: "enterprise", displayName: "Demo Enterprise", role: "member", permissionLevel: 5, tierSlug: "enterprise" },
];

async function main() {
  const passwordHash = await hashPassword(PASSWORD);
  const now = new Date();
  const periodEnd = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000); // +1y

  const tiers = await db.subscriptionTier.findMany({
    select: { id: true, slug: true, yearlyPrice: true, price: true },
  });
  const tierBySlug = new Map(tiers.map((t) => [t.slug, t]));

  for (const d of DEMOS) {
    const email = `${d.key}@${DOMAIN}`;
    const username = `demo_${d.key}`;

    const user = await db.user.upsert({
      where: { email },
      update: {
        passwordHash,
        role: d.role,
        permissionLevel: d.permissionLevel,
        emailVerified: now,
        emailVerifiedAt: now,
        disabledAt: null,
        displayName: d.displayName,
        name: d.displayName,
        selectedPath: "server_owner",
        isLifetime: d.role === "admin",
      },
      create: {
        email,
        username,
        passwordHash,
        role: d.role,
        permissionLevel: d.permissionLevel,
        emailVerified: now,
        emailVerifiedAt: now,
        displayName: d.displayName,
        name: d.displayName,
        selectedPath: "server_owner",
        isLifetime: d.role === "admin",
      },
    });

    // Active subscription for the tiered demos (drives the tier label in-app)
    if (d.tierSlug) {
      const tier = tierBySlug.get(d.tierSlug);
      if (!tier) throw new Error(`Missing SubscriptionTier slug: ${d.tierSlug}`);
      const stripeSubscriptionId = `demo_sub_${d.key}`;
      const subData = {
        userId: user.id,
        tierId: tier.id,
        status: "active",
        interval: "yearly",
        currency: "USD",
        amountMinor: tier.yearlyPrice ?? tier.price,
        seats: 1,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
      };
      await db.subscription.upsert({
        where: { stripeSubscriptionId },
        update: subData,
        create: { stripeSubscriptionId, ...subData },
      });
    }

    console.log(`✓ ${email.padEnd(36)} ${d.role.padEnd(6)} L${d.permissionLevel} ${d.tierSlug ?? "(admin)"}`);
  }

  console.log(`\nPassword for all 4 accounts: ${PASSWORD}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[seed-demo-accounts] failed:", err);
    process.exit(1);
  });

