// Retired duplicate power-up seed. The clean launch has no approved public
// version of these SKUs, so this historical entrypoint only deactivates them.
import { db } from "../src/lib/db";

const RETIRED_SLUGS = [
  "tebex-store-audit",
  "done-with-you-launch",
  "quarterly-strategy-review",
  "script-review",
  "script-conflict-resolver",
  "server-launch-blueprint-7day",
];

async function main() {
  const result = await db.product.updateMany({
    where: { slug: { in: RETIRED_SLUGS } },
    data: { isActive: false },
  });
  console.log(`retired duplicate power-up rows: ${result.count}`);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
