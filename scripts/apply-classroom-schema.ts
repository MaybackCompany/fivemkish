import { readFile } from "node:fs/promises";
import path from "node:path";
import { createConnection } from "mariadb";

const migrations = [
  "prisma/migrations/20260716210500_lesson_publishing/migration.sql",
  "prisma/migrations/20260716215500_media_asset_lesson_ownership/migration.sql",
];

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const url = new URL(process.env.DATABASE_URL);
  const connection = await createConnection({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
  });
  try {
    for (const relativePath of migrations) {
      const sql = await readFile(path.resolve(relativePath), "utf8");
      const statements = sql
        .split(";")
        .map((statement) => statement.trim())
        .filter(Boolean);
      for (const statement of statements) await connection.query(statement);
      console.log(`Applied ${relativePath}`);
    }
  } finally {
    await connection.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Classroom schema migration failed");
  process.exitCode = 1;
});

