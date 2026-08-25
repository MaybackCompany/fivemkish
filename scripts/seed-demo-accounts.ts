// Create 4 demo login accounts to walk the customer journey by tier.
// Email + password login (no Discord needed), email pre-verified.
//   admin@demo.fivemcoach.local      → admin role, permLevel 5
//   builder@demo.fivemcoach.local    → Builder (pro)  tier, permLevel 2
//   elite@demo.fivemcoach.local      → Elite          tier, permLevel 3
//   enterprise@demo.fivemcoach.local → Enterprise     tier, permLevel 5
// Requires an explicit, per-run password and opt-in. Never run against
// production. Idempotent (upsert by email).
// Run: ALLOW_DEMO_ACCOUNT_SEED=true DEMO_ACCOUNT_PASSWORD='<unique secret>'
//      npx tsx --env-file=.env scripts/seed-demo-accounts.ts

import { db } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth-crypto";

const PASSWORD = process.env.DEMO_ACCOUNT_PASSWORD ?? "";
const DOMAIN = "demo.fivemcoach.local";
const ADMIN_DISCORD_ID = "local-review-admin";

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
  if (process.env.ALLOW_DEMO_ACCOUNT_SEED !== "true") {
    throw new Error("Refusing to seed demo accounts without ALLOW_DEMO_ACCOUNT_SEED=true.");
  }
  if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
    throw new Error("Refusing to seed demo accounts in production.");
  }
  if (PASSWORD.length < 16) {
    throw new Error("DEMO_ACCOUNT_PASSWORD must be a unique value of at least 16 characters.");
  }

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
        selectedAudiencePath: "server_owner",
        onboardingCompletedAt: now,
        discordId: d.role === "admin" ? ADMIN_DISCORD_ID : null,
        discordRolesClaimed: true,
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
        selectedAudiencePath: "server_owner",
        onboardingCompletedAt: now,
        discordId: d.role === "admin" ? ADMIN_DISCORD_ID : null,
        discordRolesClaimed: true,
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

  console.log("\nDemo accounts created. The password was not printed.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[seed-demo-accounts] failed:", err);
    process.exit(1);
  });
