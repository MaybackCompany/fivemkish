// Retired legacy catalog seed. These offers are not approved for the clean
// launch, so rerunning the historical entrypoint can only deactivate them.
import { db } from "../src/lib/db";

const RETIRED_SLUGS = [
  "server-launch-blueprint-7day",
  "first-script-48hours",
  "first-tebex-sale-72hours",
  "debug-triage-pack",
  "script-review",
  "quarterly-strategy-review",
];

async function main() {
  const result = await db.product.updateMany({
    where: { slug: { in: RETIRED_SLUGS } },
    data: { isActive: false },
  });
  console.log(`retired legacy catalog rows: ${result.count}`);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
