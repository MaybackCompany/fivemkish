// One-off: apply the rewritten 7-day activation plan to a live DB.
// Mirrors the activationTasks block in prisma/seed.ts (2026-06 rewrite:
// every day links to a real lesson/guide, no "/" placeholders).
// Upserts by [path, dayNumber] so task ids — and user progress rows that
// point at them — survive. Legacy "entrepreneur" rows are deleted only
// when no user progress references them; otherwise left in place (the
// path is normalized to "developer" in the UI, so they are unreachable).
// Run: npx tsx --env-file=.env scripts/update-activation-tasks.ts

import { db } from "../src/lib/db";


const TASKS = [
  { path: "server_owner", dayNumber: 1, title: "Pick the stack you can actually finish", description: "Choose Qbox, QBCore, or ESX with the framework guide and commit to one stack.", actionUrl: "/resources/framework-setup-guide", iconEmoji: "🔧" },
  { path: "server_owner", dayNumber: 2, title: "Start FXServer and txAdmin locally", description: "Install artifacts, launch txAdmin, and create your Cfx.re Portal key.", actionUrl: "/classroom/qu-server-creator?lesson=artifacts-txadmin", iconEmoji: "🖥️" },
  { path: "server_owner", dayNumber: 3, title: "Join your own server", description: "Connect from the FiveM client and verify the txAdmin in-game menu.", actionUrl: "/classroom/qu-server-creator?lesson=connect-restart", iconEmoji: "🔌" },
  { path: "server_owner", dayNumber: 4, title: "Make server.cfg safe and readable", description: "Set name, license key, OneSync, and resource order deliberately.", actionUrl: "/classroom/qu-server-creator?lesson=server-cfg", iconEmoji: "⚙️" },
  { path: "server_owner", dayNumber: 5, title: "Install the dependency spine", description: "Add MariaDB, oxmysql, ox_lib, and your framework in the correct order.", actionUrl: "/classroom/qu-server-creator", iconEmoji: "🗄️" },
  { path: "server_owner", dayNumber: 6, title: "Add one essential gameplay script", description: "Install one essential resource and validate it with a tester, not a guess.", actionUrl: "/resources/essential-scripts-pack", iconEmoji: "📦" },
  { path: "server_owner", dayNumber: 7, title: "Run a tiny launch QA", description: "Invite three testers, capture issues, and decide whether to fix or launch.", actionUrl: "/classroom/qu-server-creator", iconEmoji: "🚀" },

  { path: "developer", dayNumber: 1, title: "Print your first Lua line", description: "Use the Lua starter to print one line and understand where it appears.", actionUrl: "/classroom/qu-script-creator?lesson=first-line-of-lua", iconEmoji: "💻" },
  { path: "developer", dayNumber: 2, title: "Set up VS Code for FiveM", description: "Install the Lua language server and CfxLua IntelliSense, then open a resource folder.", actionUrl: "/classroom/qu-script-creator?lesson=vscode-fivem-setup", iconEmoji: "⚙️" },
  { path: "developer", dayNumber: 3, title: "Build a minimal resource", description: "Create fxmanifest.lua plus client/server files, and start it cleanly.", actionUrl: "/classroom/qu-script-creator?lesson=anatomy-of-a-resource", iconEmoji: "📁" },
  { path: "developer", dayNumber: 4, title: "Touch the game world with a native", description: "Read a native, call it from the right side, and see visible in-game output.", actionUrl: "/classroom/qu-script-creator?lesson=natives-toolbox", iconEmoji: "🔍" },
  { path: "developer", dayNumber: 5, title: "Spawn and clean up an entity", description: "Use safe spawn and cleanup patterns instead of leaking objects and peds.", actionUrl: "/classroom/qu-script-creator?lesson=spawning-entities-safely", iconEmoji: "📦" },
  { path: "developer", dayNumber: 6, title: "Save one value to the database", description: "Use oxmysql with MariaDB and HeidiSQL to insert and fetch a simple record.", actionUrl: "/classroom/qu-script-creator?lesson=sql-from-zero", iconEmoji: "🗄️" },
  { path: "developer", dayNumber: 7, title: "Package for feedback", description: "Push to GitHub, write a README, and share a small test checklist.", actionUrl: "/classroom/qu-script-creator?lesson=github-desktop", iconEmoji: "🚀" },
];

async function main() {
  for (const task of TASKS) {
    await db.activationTask.upsert({
      where: { path_dayNumber: { path: task.path, dayNumber: task.dayNumber } },
      update: task,
      create: task,
    });
  }
  console.log(`Upserted ${TASKS.length} activation tasks (server_owner + developer)`);

  const legacy = await db.activationTask.findMany({
    where: { path: "entrepreneur" },
    include: { _count: { select: { userProgress: true } } },
  });
  const deletable = legacy.filter((t) => t._count.userProgress === 0).map((t) => t.id);
  if (deletable.length > 0) {
    await db.activationTask.deleteMany({ where: { id: { in: deletable } } });
  }
  console.log(
    `Entrepreneur tasks: ${legacy.length} found, ${deletable.length} deleted, ${legacy.length - deletable.length} kept (have user progress)`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[update-activation-tasks] failed:", err);
    process.exit(1);
  });

