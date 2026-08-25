// Retired pre-launch power-up seed. The canonical catalog now lives in
// seed-addon-products.ts; these historical rows must remain unpublished.
import { db } from "../src/lib/db";

const RETIRED_SLUGS = [
  "stack-diagnostics",
  "script-rescue",
  "performance-audit",
  "monetization-blueprint",
  "growth-launch-plan",
  "tebex-store-buildout",
  "infra-setup",
  "differentiation-workshop",
  "fivem-scripting-masterclass",
  "server-starter-bundle",
  "quasar-certified-developer",
];

async function main() {
  const result = await db.product.updateMany({
    where: { slug: { in: RETIRED_SLUGS } },
    data: { isActive: false },
  });
  console.log(`retired legacy power-up rows: ${result.count}`);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
