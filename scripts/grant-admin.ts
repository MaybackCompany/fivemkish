// Grant (or revoke) the admin role by email. Idempotent; run on any env:
//   npx tsx --env-file=.env scripts/grant-admin.ts user@example.com
//   npx tsx --env-file=.env scripts/grant-admin.ts user@example.com --revoke
import { db } from "../src/lib/db";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const revoke = process.argv.includes("--revoke");
  if (!email || !email.includes("@")) {
    console.error("Usage: npx tsx --env-file=.env scripts/grant-admin.ts <email> [--revoke]");
    process.exit(1);
  }

  const user = await db.user.findFirst({
    where: { email },
    select: { id: true, email: true, role: true, displayName: true },
  });
  if (!user) {
    console.error(`No user found with email ${email}. They must sign in once first.`);
    process.exit(1);
  }

  const role = revoke ? "member" : "admin";
  if (user.role === role) {
    console.log(`${user.email} already has role "${role}". Nothing to do.`);
  } else {
    await db.user.update({ where: { id: user.id }, data: { role } });
    console.log(`${user.email} (${user.displayName ?? "no name"}): ${user.role} -> ${role}`);
  }
  await db.$disconnect();
}

main();

