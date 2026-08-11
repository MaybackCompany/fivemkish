import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { COURSE_CONTENT } from "./content/courses.js";

const url = new URL(process.env.DATABASE_URL!);
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: url.port ? Number(url.port) : 3306,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  connectionLimit: 10,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  // ─── Default Categories ──────────────────────────────────
  // Lean canonical set: 4 manual categories (+ the implicit "All" in the UI).
  // "Events" is intentionally absent — it is calendar-sourced, not a manual
  // category. Survivor slugs are kept stable (general / showcase /
  // help-support / announcements) so existing posts, PostComposer, and
  // CommunityFeed mappings keep resolving. "Help & Support" is renamed to
  // "Help" in place (same slug). Removed categories (Scripts & Resources,
  // Tutorials, Server Setup, Tebex & Business) are re-pointed and deleted by
  // scripts/remap-community-categories.ts — this seed only defines survivors.
  const categories = [
    { name: "General",       slug: "general",       emoji: "💬", position: 0, description: "General discussion" },
    { name: "Help",          slug: "help-support",  emoji: "🆘", position: 1, description: "Ask questions, get answers" },
    { name: "Showcase",      slug: "showcase",      emoji: "🎨", position: 2, description: "Show off your work" },
    { name: "Announcements", slug: "announcements", emoji: "📢", position: 3, description: "Official updates and news" },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
  }
  console.log(`Seeded ${categories.length} categories (General, Help, Showcase, Announcements)`);

  // ─── Subscription Tiers ─────────────────────────────────
  const tiers = [
    {
      name: "Archive",
      slug: "archive",
      description: "Keep access to purchased content and the resource library.",
      price: 999,
      yearlyPrice: 7999,
      quarterlyPrice: null,
      lifetimePrice: null,
      permissionLevel: 0,
      featuresJson: JSON.stringify([
        "Access to purchased products",
        "Resource library",
        "Community read-only",
      ]),
      trialDays: 0,
      isHighlighted: false,
      visible: false,
      position: -1,
    },
    {
      name: "Builder",
      slug: "pro",
      description: "Self-serve lessons, checklists, resources, and community structure for building your FiveM server in the right order.",
      price: 3499,
      yearlyPrice: 29900,
      quarterlyPrice: null,
      lifetimePrice: 40399,
      permissionLevel: 2,
      featuresJson: JSON.stringify([
        "FiveM Starter Kit: full written curriculum plus our exact tool and config stack",
        "Your role bonus at checkout: Server Launch Kit or Script Builder Kit",
        "Community, checklists, cohorts, and live events",
        "Tebex monetization and launch templates",
        "Server stage roadmap and weekly build order",
        "Quasar ecosystem benefits",
      ]),
      trialDays: 0,
      isHighlighted: false,
      visible: true,
      position: 0,
    },
    {
      name: "Elite",
      slug: "elite",
      description: "Private guidance, Lua access, priority Quasar support, partner perks, and roadmap reviews for serious builders.",
      price: 8999,
      yearlyPrice: 89900,
      quarterlyPrice: null,
      lifetimePrice: 69199,
      permissionLevel: 3,
      featuresJson: JSON.stringify([
        "FiveM Starter Kit: full written curriculum plus our exact tool and config stack",
        "Everything in Builder",
        "Monthly 1-on-1 calls with Kishi and weekly project reviews",
        "Lua and script architecture access",
        "Quasar developer priority access",
        "Free production VPS month plus Modora Discord bot",
      ]),
      trialDays: 0,
      isHighlighted: true,
      visible: true,
      position: 1,
    },
    {
      name: "Enterprise",
      slug: "enterprise",
      description: "Scoped Quasar execution for owners who need implementation, configuration, installation, planning, or custom work.",
      price: 84900,
      yearlyPrice: 149900,
      quarterlyPrice: null,
      lifetimePrice: 219900,
      permissionLevel: 5,
      featuresJson: JSON.stringify([
        "Everything in Elite, plus done-with-you execution from the Quasar dev team",
        "A bundle of 1-on-1 calls with Kishi on strategy and direction",
        "Kickoff, milestone reviews, and execution roadmap",
        "Server installs and configuration within scope",
        "Custom script work within hour cap",
        "Discord, Tebex, and launch setup support, with full handoff",
      ]),
      trialDays: 0,
      isHighlighted: false,
      visible: false,
      position: 2,
    },
  ];

  // Delete Starter tier if it exists
  await prisma.subscriptionTier.deleteMany({ where: { slug: "starter" } });

  for (const tier of tiers) {
    await prisma.subscriptionTier.upsert({
      where: { slug: tier.slug },
      update: tier,
      create: tier,
    });
  }
  console.log("Seeded 4 subscription tiers (Archive, Builder, Elite, Enterprise)");

  // ─── Products (one-time purchases) ─────────────────────
  const products = [
    {
      title: "FiveM Scripting Masterclass",
      slug: "fivem-scripting-masterclass",
      description: "Comprehensive course covering everything from Lua basics to advanced NUI frameworks.",
      price: 9700,
      type: "course",
      deliveryType: "instant",
      // Hidden until the backing course actually exists in the classroom.
      // Selling an instant-delivery course that delivers nothing = chargeback risk.
      isActive: false,
    },
    {
      title: "Server Starter Bundle",
      slug: "server-starter-bundle",
      description: "Pre-configured server resources, scripts, and setup guides to launch your FiveM server.",
      price: 19700,
      type: "bundle",
      deliveryType: "instant",
    },
    {
      title: "Quasar Certified Developer",
      slug: "quasar-certified-developer",
      description: "Earn your certification and prove your FiveM development expertise.",
      price: 29700,
      type: "certification",
      deliveryType: "instant",
      // Hidden until an assessment + credential-issuance flow exists.
      // There is no certification mechanism in the codebase yet.
      isActive: false,
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }
  console.log("Seeded 3 products");

  // ─── Demo Users ──────────────────────────────────────
  // Fabricated personas + success-story posts are demo-only. They must NEVER
  // run against production (FTC endorsement-rule exposure: fake testimonials
  // and engagement counts). Opt in explicitly and only outside production.
  const SEED_DEMO =
    process.env.NODE_ENV !== "production" && process.env.SEED_DEMO_DATA === "true";

  const userRecords: Awaited<ReturnType<typeof prisma.user.upsert>>[] = [];
  if (SEED_DEMO) {
    const demoUsers = [
      { discordId: "demo-alex", username: "alexdev", displayName: "Alex Rivera", role: "member", permissionLevel: 3 },
      { discordId: "demo-maya", username: "mayacraft", displayName: "Maya Chen", role: "member", permissionLevel: 2 },
      { discordId: "demo-jordan", username: "jordanfivem", displayName: "Jordan Blake", role: "member", permissionLevel: 2 },
      { discordId: "demo-riley", username: "rileymod", displayName: "Riley Torres", role: "member", permissionLevel: 1 },
      { discordId: "demo-casey", username: "caseyscripts", displayName: "Casey Park", role: "member", permissionLevel: 3 },
    ];

    for (const u of demoUsers) {
      const user = await prisma.user.upsert({
        where: { discordId: u.discordId },
        update: { displayName: u.displayName },
        create: u,
      });
      userRecords.push(user);
    }
    console.log("Seeded 5 demo users");
  } else {
    console.log("Skipped demo users (set SEED_DEMO_DATA=true in non-prod to include)");
  }

  // ─── Demo Posts ──────────────────────────────────────
  const generalCat = await prisma.category.findUnique({ where: { slug: "general" } });
  const showcaseCat = await prisma.category.findUnique({ where: { slug: "showcase" } });
  const helpCat = await prisma.category.findUnique({ where: { slug: "help-support" } });

  // Use the dev-admin user as the community owner
  const adminUser = await prisma.user.findUnique({ where: { discordId: "000000000000000000" } });
  const postAuthor = adminUser?.id ?? userRecords[0]?.id;

  if (SEED_DEMO && postAuthor && generalCat && showcaseCat && helpCat) {
    const posts = [
      {
        authorId: postAuthor,
        categoryId: generalCat.id,
        title: "Welcome to FiveM Coach by Quasar. Start here.",
        content: "<p>Hey everyone! Welcome to the community. Here's how to get the most out of your membership:</p><p><strong>1.</strong> Introduce yourself in the comments below<br><strong>2.</strong> Check out the Classroom for structured courses<br><strong>3.</strong> Join our weekly live sessions on the Calendar<br><strong>4.</strong> Engage with posts to earn XP and climb the leaderboard</p><p>Let's build something great together!</p>",
        postType: "discussion",
        isPinned: true,
        likeCount: 24,
        commentCount: 8,
      },
      {
        authorId: userRecords[0].id,
        categoryId: showcaseCat.id,
        title: "Just launched my first FiveM roleplay server — 50 players in week 1!",
        content: "<p>After 3 months of following the courses here, I finally launched my RP server. Used the ESX framework tutorials from Module 3 and the performance optimization tips from the advanced course.</p><p>50 unique players in the first week. Revenue already covering server costs. Couldn't have done it without this community. 🚀</p>",
        postType: "showcase",
        likeCount: 47,
        commentCount: 12,
      },
      {
        authorId: userRecords[1].id,
        categoryId: helpCat.id,
        title: "Best practices for server monetization with Tebex?",
        content: "<p>I'm setting up my Tebex store and want to make sure I'm not making common mistakes. What are your top tips for:</p><ul><li>Pricing strategy for cosmetic items</li><li>Subscription vs one-time purchases</li><li>Handling chargebacks</li></ul><p>Any advice from experienced server owners would be amazing!</p>",
        postType: "question",
        likeCount: 15,
        commentCount: 6,
      },
      {
        authorId: userRecords[2].id,
        categoryId: generalCat.id,
        title: "The gamification system here is genuinely addictive",
        content: "<p>I didn't expect the XP and leaderboard system to motivate me this much, but honestly it's working. Seeing my level go up after each course lesson completed is satisfying.</p><p>Currently Level 3 — aiming for Veteran by end of month. Who else is grinding? 💪</p>",
        postType: "discussion",
        likeCount: 31,
        commentCount: 9,
      },
      {
        authorId: userRecords[4].id,
        categoryId: showcaseCat.id,
        title: "Custom HUD script I built — free for the community",
        content: "<p>I spent the last 2 weeks building a clean, minimal HUD for FiveM. Features:</p><ul><li>Health, armor, hunger, thirst bars</li><li>Minimap integration</li><li>Voice chat indicator</li><li>0.01ms idle, 0.03ms active</li></ul><p>Dropping it free for the Quasar community. Link in comments. Feedback welcome!</p>",
        postType: "resource",
        likeCount: 62,
        commentCount: 18,
      },
    ];

    for (const p of posts) {
      const existing = await prisma.post.findFirst({ where: { title: p.title } });
      if (!existing) {
        await prisma.post.create({ data: p });
      }
    }
    console.log("Seeded 5 demo posts");
  }

  // ─── Demo Courses ────────────────────────────────────
  // Three audience tracks (server owner / developer / entrepreneur), each with
  // real authored lesson content. Source of truth: prisma/content/courses.ts.
  for (const c of COURSE_CONTENT) {
    const existing = await prisma.course.findFirst({ where: { slug: c.slug } });
    if (existing) continue;
    const course = await prisma.course.create({
      data: {
        title: c.title,
        slug: c.slug,
        description: c.description,
        permissionLevel: c.permissionLevel,
        published: c.published,
        position: c.position,
      },
    });
    const mod = await prisma.module.create({
      data: { courseId: course.id, title: "Getting Started", position: 0 },
    });
    await prisma.lesson.createMany({
      data: c.lessons.map((l) => ({
        moduleId: mod.id,
        title: l.title,
        position: l.position,
        contentType: l.contentType,
        blocksJson: JSON.stringify(l.blocks),
      })),
    });
  }
  console.log(`Seeded ${COURSE_CONTENT.length} courses with modules + lessons`);

  // ─── Demo Events ─────────────────────────────────────
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const eventCreator = adminUser?.id ?? userRecords[0]?.id;
  const events = eventCreator ? [
    {
      title: "Server Launch Workshop",
      slug: "server-launch-workshop-live",
      description: "Live walkthrough of launching your first FiveM server. We'll cover server.cfg, resources, and first-day operations.",
      startTime: nextWeek,
      duration: 120,
      timezone: "America/New_York",
      locationType: "online",
      platform: "Google Meet",
      published: true,
      createdById: eventCreator,
    },
    {
      title: "Monthly Community Hangout",
      slug: "monthly-community-hangout-live",
      description: "Casual hangout for community members. Share wins, ask questions, and connect with fellow server owners.",
      startTime: nextMonth,
      duration: 60,
      timezone: "America/New_York",
      locationType: "online",
      platform: "Discord",
      published: true,
      isRecurring: true,
      rrule: "FREQ=MONTHLY;BYDAY=4SA",
      createdById: eventCreator,
    },
  ] : [];

  for (const e of events) {
    const existing = await prisma.event.findFirst({ where: { slug: e.slug } });
    if (!existing) {
      await prisma.event.create({ data: e });
    }
  }
  console.log("Seeded 2 demo events");

  // ─── Path Milestones ─────────────────────────────────────
  const milestones = [
    // Server Owner Path
    { path: "server_owner", position: 1, title: "Choose your framework", description: "Pick between ESX, QBCore, or QBox as your server foundation.", actionType: "lesson", iconEmoji: "🔧" },
    { path: "server_owner", position: 2, title: "Set up your local dev server", description: "Install and configure a local FiveM server for testing.", actionType: "lesson", iconEmoji: "🖥️" },
    { path: "server_owner", position: 3, title: "Install essential scripts", description: "Add core scripts: inventory, phone, housing, vehicles, and jobs.", actionType: "lesson", iconEmoji: "📦" },
    { path: "server_owner", position: 4, title: "Configure economy & jobs", description: "Set up balanced pricing, jobs, and money sinks for your server.", actionType: "lesson", iconEmoji: "💰" },
    { path: "server_owner", position: 5, title: "Set up admin tools & permissions", description: "Install txAdmin, set up ACE permissions, and configure moderation tools.", actionType: "lesson", iconEmoji: "🛡️" },
    { path: "server_owner", position: 6, title: "Go live — get your first players", description: "Launch your server on the FiveM server list and attract your first players.", actionType: "checklist", iconEmoji: "🚀" },

    // Developer Path
    { path: "developer", position: 1, title: "Set up your dev environment", description: "Install VS Code, Lua extensions, and connect to a local FiveM server.", actionType: "lesson", iconEmoji: "⚙️" },
    { path: "developer", position: 2, title: "Learn the FiveM resource structure", description: "Understand fxmanifest.lua, client/server files, and the resource lifecycle.", actionType: "lesson", iconEmoji: "📁" },
    { path: "developer", position: 3, title: "Build your first client script", description: "Create a working client-side script with commands and events.", actionType: "lesson", iconEmoji: "💻" },
    { path: "developer", position: 4, title: "Build your first server script", description: "Create server-side logic with database integration and callbacks.", actionType: "lesson", iconEmoji: "🗄️" },
    { path: "developer", position: 5, title: "Add NUI (UI) to your script", description: "Build a user interface for your script using HTML, CSS, and JavaScript.", actionType: "lesson", iconEmoji: "🎨" },
    { path: "developer", position: 6, title: "Publish & sell on Tebex", description: "Package your script, create a listing, and make your first sale.", actionType: "checklist", iconEmoji: "🚀" },

    // Entrepreneur Path
    { path: "entrepreneur", position: 1, title: "Set up your Tebex store", description: "Create your Tebex account, configure payments, and design your storefront.", actionType: "lesson", iconEmoji: "🏪" },
    { path: "entrepreneur", position: 2, title: "Choose your niche & pricing strategy", description: "Research the market, find gaps, and set competitive pricing.", actionType: "lesson", iconEmoji: "🎯" },
    { path: "entrepreneur", position: 3, title: "Create or source your first product", description: "Build your own script, commission one, or bundle existing resources.", actionType: "lesson", iconEmoji: "📦" },
    { path: "entrepreneur", position: 4, title: "Optimize your store listing", description: "Write compelling descriptions, add screenshots, and optimize for search.", actionType: "lesson", iconEmoji: "✍️" },
    { path: "entrepreneur", position: 5, title: "Launch & get your first sale", description: "Promote your store, reach potential customers, and close your first sale.", actionType: "checklist", iconEmoji: "💸" },
    { path: "entrepreneur", position: 6, title: "Scale with bundles & marketing", description: "Create product bundles, run promotions, and build a repeat customer base.", actionType: "checklist", iconEmoji: "📈" },
  ];

  for (const m of milestones) {
    await prisma.pathMilestone.upsert({
      where: { path_position: { path: m.path, position: m.position } },
      update: m,
      create: m,
    });
  }
  console.log("Seeded 18 path milestones (3 paths x 6 milestones)");

  // ─── Activation Tasks (7-Day Onboarding) ─────────────────
  // Each day ends in a visible proof (connect, print, spawn/save) and links
  // to a real lesson (Quasar University) or in-app guide — no "/" placeholders.
  // The legacy "entrepreneur" 7-day track is retired: the path is normalized
  // to "developer" everywhere, and monetization is a post-proof module.
  const QU = (process.env.NEXT_PUBLIC_QU_LESSONS_URL ?? "https://quasaruniversity.com").replace(/\/$/, "");
  const activationTasks = [
    // Server Owner — proof arc: stack chosen → server runs → you join it → config safe → deps clean → feature works → testers in
    { path: "server_owner", dayNumber: 1, title: "Pick the stack you can actually finish", description: "Choose Qbox, QBCore, or ESX with the framework guide and commit to one stack.", actionUrl: "/resources/framework-setup-guide", iconEmoji: "🔧" },
    { path: "server_owner", dayNumber: 2, title: "Start FXServer and txAdmin locally", description: "Install artifacts, launch txAdmin, and create your Cfx.re Portal key.", actionUrl: `${QU}/lessons/artifacts-txadmin`, iconEmoji: "🖥️" },
    { path: "server_owner", dayNumber: 3, title: "Join your own server", description: "Connect from the FiveM client and verify the txAdmin in-game menu.", actionUrl: `${QU}/lessons/connect-restart`, iconEmoji: "🔌" },
    { path: "server_owner", dayNumber: 4, title: "Make server.cfg safe and readable", description: "Set name, license key, OneSync, and resource order deliberately.", actionUrl: `${QU}/lessons/server-cfg`, iconEmoji: "⚙️" },
    { path: "server_owner", dayNumber: 5, title: "Install the dependency spine", description: "Add MariaDB, oxmysql, ox_lib, and your framework in the correct order.", actionUrl: `${QU}/server/stack-dependencies`, iconEmoji: "🗄️" },
    { path: "server_owner", dayNumber: 6, title: "Add one essential gameplay script", description: "Install one essential resource and validate it with a tester, not a guess.", actionUrl: "/resources/essential-scripts-pack", iconEmoji: "📦" },
    { path: "server_owner", dayNumber: 7, title: "Run a tiny launch QA", description: "Invite three testers, capture issues, and decide whether to fix or launch.", actionUrl: `${QU}/server/qa-launch`, iconEmoji: "🚀" },

    // Developer — proof arc: line prints → editor ready → resource starts → native fires → entity spawns → row saves → someone reviews it
    { path: "developer", dayNumber: 1, title: "Print your first Lua line", description: "Use the Lua starter to print one line and understand where it appears.", actionUrl: `${QU}/lessons/first-line-of-lua`, iconEmoji: "💻" },
    { path: "developer", dayNumber: 2, title: "Set up VS Code for FiveM", description: "Install the Lua language server and CfxLua IntelliSense, then open a resource folder.", actionUrl: `${QU}/lessons/vscode-fivem-setup`, iconEmoji: "⚙️" },
    { path: "developer", dayNumber: 3, title: "Build a minimal resource", description: "Create fxmanifest.lua plus client/server files, and start it cleanly.", actionUrl: `${QU}/lessons/anatomy-of-a-resource`, iconEmoji: "📁" },
    { path: "developer", dayNumber: 4, title: "Touch the game world with a native", description: "Read a native, call it from the right side, and see visible in-game output.", actionUrl: `${QU}/lessons/natives-toolbox`, iconEmoji: "🔍" },
    { path: "developer", dayNumber: 5, title: "Spawn and clean up an entity", description: "Use safe spawn and cleanup patterns instead of leaking objects and peds.", actionUrl: `${QU}/lessons/spawning-entities-safely`, iconEmoji: "📦" },
    { path: "developer", dayNumber: 6, title: "Save one value to the database", description: "Use oxmysql with MariaDB and HeidiSQL to insert and fetch a simple record.", actionUrl: `${QU}/lessons/sql-from-zero`, iconEmoji: "🗄️" },
    { path: "developer", dayNumber: 7, title: "Package for feedback", description: "Push to GitHub, write a README, and share a small test checklist.", actionUrl: `${QU}/lessons/github-desktop`, iconEmoji: "🚀" },
  ];

  for (const task of activationTasks) {
    await prisma.activationTask.upsert({
      where: { path_dayNumber: { path: task.path, dayNumber: task.dayNumber } },
      update: task,
      create: task,
    });
  }
  console.log("Seeded 14 activation tasks (2 paths x 7 days)");

  // ─── Low-Ticket Products ───────────────────────────────────
  const lowTicketProducts = [
    {
      title: "Server Launch Kit",
      slug: "server-launch-kit",
      description: "Launch a server players actually join without burning a week on setup. The run-a-server track, a tuned txAdmin profile, a production server.cfg, and ready-to-import database templates. Pre-configured so you go live in a weekend.",
      price: 4900,
      type: "bundle",
      deliveryType: "instant",
      pathTag: "server_owner",
      outcomePromise: "Go live in a weekend, not a month",
    },
    {
      title: "Script Builder Kit",
      slug: "script-builder-kit",
      description: "Ship and sell your first script faster, with the system behind 60,000+ scripts sold. The Lua starter, our 12 production resource templates, the scripts and game-world tracks, and the Tebex script-selling blueprint.",
      price: 4900,
      type: "bundle",
      deliveryType: "instant",
      pathTag: "developer",
      outcomePromise: "Ship and list a paid script on Tebex",
    },
    {
      title: "Performance Fix Pack",
      slug: "performance-fix-pack",
      description: "Diagnose and fix server lag. Includes performance audit checklist, optimization configs, and monitoring setup guide.",
      price: 1400,
      type: "resource",
      deliveryType: "instant",
      pathTag: "server_owner",
      outcomePromise: "Fix lag and optimize under 5ms",
    },
    {
      title: "Lua Starter Pack",
      slug: "lua-starter-pack",
      description: "Everything to build your first FiveM script. Includes boilerplate template, code examples, and step-by-step tutorial.",
      price: 1400,
      type: "resource",
      deliveryType: "instant",
      pathTag: "developer",
      outcomePromise: "Build your first script in 48h",
    },
    {
      title: "Script Selling Blueprint",
      slug: "script-selling-blueprint",
      description: "The complete playbook for publishing and selling FiveM scripts on Tebex. Pricing, listing optimization, and marketing.",
      price: 1900,
      type: "resource",
      deliveryType: "instant",
      pathTag: "developer",
      outcomePromise: "Publish and sell on Tebex in 7 days",
    },
    {
      title: "Tebex Growth Kit",
      slug: "tebex-growth-kit",
      description: "Set up, optimize, and scale your Tebex store. Store design, SEO, cross-selling, and conversion optimization.",
      price: 2400,
      type: "bundle",
      deliveryType: "instant",
      pathTag: "entrepreneur",
      outcomePromise: "Set up and optimize your store",
    },
    {
      title: "First Sale Blueprint",
      slug: "first-sale-blueprint-product",
      description: "The 10-step system to get your first Tebex sale in 72 hours. Includes templates, scripts, and promotion strategy.",
      price: 1400,
      type: "resource",
      deliveryType: "instant",
      pathTag: "entrepreneur",
      outcomePromise: "Get your first Tebex sale in 72h",
    },
  ];

  for (const product of lowTicketProducts) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }
  console.log("Seeded 6 low-ticket products");

  // ─── Strategy & Consultation Products ──────────────────
  const strategyProducts = [
    {
      title: "Strategy Bundle",
      slug: "strategy-bundle",
      description: "Elite membership + 3x 60-minute strategy sessions. Get personalized guidance on your server, scripts, or Tebex store from Kishi — the co-founder of the #1 FiveM marketplace.",
      price: 11900,
      type: "bundle",
      deliveryType: "instant",
      pathTag: null,
      outcomePromise: "Personalized strategy + elite access",
    },
    {
      title: "1-on-1 Strategy Session",
      slug: "strategy-session-single",
      description: "60-minute deep-dive on your project — server growth, script development, or Tebex monetization. Conducted by Kishi, co-founder of Quasar Store (60,000+ scripts sold).",
      price: 4900,
      type: "consultation",
      deliveryType: "instant",
      pathTag: null,
      outcomePromise: "Walk away with a clear action plan",
    },
    {
      // EUR 150 one-time. Live Stripe price (KGA TECH FZ LLC).
      title: "3 Strategy Calls with Kishi and the Quasar Devs",
      slug: "strategy-sessions-3pack",
      description: "Three private 1-on-1 calls with Kishi (6x Tebex Legend) and the Quasar dev team. Bring your server or script: we map the build, review your code, and hand you a written action plan after each call.",
      price: 15000,
      stripePriceId: "price_1TiTFK5wk9TtaRRgJtSoccFj",
      type: "consultation",
      deliveryType: "instant",
      pathTag: null,
      outcomePromise: "A written action plan after every call",
    },
  ];

  for (const product of strategyProducts) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }
  console.log("Seeded 3 strategy/consultation products");

  // ─── Audit & Service Products (ARPU expansion) ─────────
  const auditProducts = [
    {
      title: "Server Growth Audit",
      slug: "server-growth-audit",
      description: "Full review of your server config, economy balance, player retention, and growth potential. You get a written report with a prioritized action plan. Conducted by Kishi and the Quasar team.",
      price: 7900,
      type: "consultation",
      deliveryType: "scheduled",
      pathTag: "server_owner",
      outcomePromise: "Written audit report + growth action plan",
    },
    {
      title: "Tebex Conversion Audit",
      slug: "tebex-conversion-audit",
      description: "Deep review of your Tebex store: listing quality, pricing strategy, SEO, product positioning, and conversion rate. Delivered as a written report with a prioritized fix list. Reviewed by Kishi.",
      price: 7900,
      type: "consultation",
      deliveryType: "scheduled",
      pathTag: "entrepreneur",
      outcomePromise: "Store audit report + prioritized fix list",
    },
    {
      title: "Monetization Roadmap",
      slug: "monetization-roadmap",
      description: "Custom 90-day plan to reach $1K/mo on Tebex. Covers product selection, pricing, launch sequence, marketing, and scaling. Built by Kishi based on the system behind 60,000+ script sales.",
      price: 9900,
      type: "consultation",
      deliveryType: "scheduled",
      pathTag: null,
      outcomePromise: "90-day plan to $1K/mo Tebex revenue",
    },
    {
      title: "Coding Roadmap",
      slug: "coding-roadmap",
      description: "Personalized learning path based on your skill level, goals, and timeline. Covers Lua, framework mastery, NUI, and what to build first. Includes milestone checkpoints and recommended resources.",
      price: 6900,
      type: "consultation",
      deliveryType: "scheduled",
      pathTag: "developer",
      outcomePromise: "Custom learning path matched to your goals",
    },
    {
      title: "Launch Review",
      slug: "launch-review",
      description: "Expert review of your server or script before you go live. Covers code quality, performance, configuration, and launch readiness. Get a pass/fail assessment with specific fixes before you ship.",
      price: 4900,
      type: "consultation",
      deliveryType: "scheduled",
      pathTag: null,
      outcomePromise: "Ship with confidence — expert-reviewed before launch",
    },
    {
      title: "Implementation Sprint",
      slug: "implementation-sprint",
      description: "5 hours of dedicated development work on your project. Custom scripts, server configuration, Tebex setup, performance fixes, or feature builds. Done by senior Quasar developers.",
      price: 29900,
      type: "service",
      deliveryType: "scheduled",
      pathTag: null,
      outcomePromise: "5 hours of hands-on dev work — delivered in 7 days",
    },
  ];

  for (const product of auditProducts) {
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: product,
      create: product,
    });
  }
  console.log("Seeded 6 audit/service products");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });

