import { config } from "dotenv";
import { db } from "../src/lib/db.js";
import { seedToolRegistry } from "../src/lib/tools-registry.js";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const result = await seedToolRegistry(db);
  console.log(
    `Tools seed complete: created ${result.created}, updated ${result.updated}, hidden ${result.hidden}.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => {
    void db.$disconnect();
  });
