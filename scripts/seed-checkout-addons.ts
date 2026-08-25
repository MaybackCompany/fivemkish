// Retired checkout add-on seed. No add-on in this historical set is approved
// for the clean launch; do not create Stripe objects or reactivate DB rows.
import { db } from "../src/lib/db";

const RETIRED_SLUGS = [
  "server-launch-kit",
  "script-builder-kit",
  "strategy-sessions-3pack",
];

async function main() {
  const result = await db.product.updateMany({
    where: { slug: { in: RETIRED_SLUGS } },
    data: { isActive: false },
  });
  console.log(`retired checkout add-on rows: ${result.count}`);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
