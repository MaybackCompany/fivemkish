import { db } from "@/lib/db";

// Idempotent admin bootstrap. Pre-creates (or promotes) a user row by email
// with role "admin". All OAuth providers use allowDangerousEmailAccountLinking,
// so the owner's later Discord/Google sign-in (verified email match) links to
// THIS row and keeps the admin role (the signIn event never rewrites role).
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: tsx scripts/bootstrap-admin.ts <email>");
    process.exit(1);
  }

  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  });

  if (existing) {
    if (existing.role === "admin") {
      console.log(`Already admin: ${email} (id ${existing.id})`);
    } else {
      await db.user.update({ where: { id: existing.id }, data: { role: "admin" } });
      console.log(`Promoted to admin: ${email} (id ${existing.id})`);
    }
    return;
  }

  const local = email.split("@")[0] || "admin";
  const created = await db.user.create({
    data: {
      email,
      displayName: local,
      username: local,
      role: "admin",
      emailVerified: new Date(),
      emailVerifiedAt: new Date(),
    },
    select: { id: true },
  });
  console.log(`Created admin: ${email} (id ${created.id})`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
