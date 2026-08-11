import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { normalizePath } from "@/lib/user-path";
import { quLink, type ToolId } from "@/lib/tool-registry";

/* ─── Types ──────────────────────────────────────────────── */

interface RoadmapStep {
  phase: number;
  phaseTitle: string;
  title: string;
  description: string;
  estimatedDays: number;
  linkedCourseSlug: string | null;
  linkedProductSlug: string | null;
  status: string;
  /** External tools for this step (rendered as logo chips) */
  toolIds: ToolId[];
  /** Deep-link to the matching lesson/guide: absolute (QU site) or in-app path */
  lessonUrl: string | null;
  lessonLabel: string | null;
}

interface IntakeAnswers {
  goal?: string;
  experience?: string;
  framework?: string;
  blocker?: string;
  time?: string;
  budget?: string;
  server_status?: string;
  coding_level?: string;
  tebex_status?: string;
  tried_before?: string;
  outcome_90d?: string;
  support_style?: string;
}

/* ─── Time multiplier ────────────────────────────────────── */

function timeMultiplier(time: string | undefined): number {
  switch (time) {
    case "over_20": return 0.6;
    case "10_to_20": return 0.8;
    case "5_to_10": return 1.0;
    case "under_5": return 1.5;
    default: return 1.0;
  }
}

function scaleDays(base: number, mult: number): number {
  return Math.max(1, Math.round(base * mult));
}

/* ─── Warnings generator ─────────────────────────────────── */

function generateWarnings(answers: IntakeAnswers): string[] {
  const warnings: string[] = [];

  if (answers.budget === "low" && answers.goal === "server_owner") {
    warnings.push("A budget under $50/mo is tight for hosting and scripts. Prioritize a clear roadmap and avoid paid assets until the framework and niche are decided.");
  }
  if (answers.time === "under_5") {
    warnings.push("Under 5 hours/week means slower progress — that's OK. Consistency matters more than speed. Don't rush steps.");
  }
  if (answers.framework === "undecided" && answers.goal === "server_owner") {
    warnings.push("Pick a framework before buying scripts. ESX has the most free resources; QBCore is more modern. Switching later is painful.");
  }
  if (answers.tried_before === "youtube") {
    warnings.push("YouTube tutorials often teach outdated patterns. Some things you learned may need to be unlearned — that's normal.");
  }
  if (answers.experience === "beginner" && answers.outcome_90d === "first_sale") {
    warnings.push("Selling scripts within 90 days as a beginner is ambitious. Focus on building solid Lua skills first — rushing to sell leads to bad reviews.");
  }
  if (answers.support_style === "hands_on" && (answers.budget === "low" || answers.budget === "unsure")) {
    warnings.push("Hands-on implementation requires a scoped Enterprise plan. Consider starting with Builder or Elite until the budget and scope are clear.");
  }

  return warnings.slice(0, 3);
}

/* ─── Server Owner templates ──────────────────────────────── */

function serverOwnerRoadmap(answers: IntakeAnswers, mult: number): {
  title: string;
  summary: string;
  steps: RoadmapStep[];
} {
  const fw = answers.framework ?? "undecided";
  const fwLabel = fw === "esx" ? "ESX" : fw === "qbcore" ? "QBCore" : fw === "qbox" ? "QBox" : "your chosen framework";
  // Title-only framework segment: omit when undecided so the title doesn't
  // read "Your your chosen framework Server Launch Plan".
  const fwTitle = fw === "esx" || fw === "qbcore" || fw === "qbox" ? ` ${fwLabel}` : "";
  const exp = answers.experience ?? "beginner";
  const status = answers.server_status ?? "not_started";

  let title: string;
  let summary: string;

  if (exp === "beginner") {
    title = `Your${fwTitle} Server Launch Plan`;
    summary = `You're starting from scratch - that's the best place to be because you won't inherit bad habits. This plan takes you from zero to a launch-ready structure, step by step.`;
  } else if (status === "low_players" || status === "scaling") {
    title = `Your Server Growth Plan`;
    summary = `You've got a server running but need more players and better retention. This plan focuses on optimization, community building, and monetization to turn your server into a real operation.`;
  } else {
    title = `Your${fwTitle} Server Setup Plan`;
    summary = `You have some FiveM experience, so we'll skip the basics and focus on getting your server configured properly, optimized, and ready for players.`;
  }

  // Framework-specific tool cards; undecided → show all three, Qbox first
  // (recommended modern default per 2026 research pass).
  const fwTools: ToolId[] =
    fw === "esx" ? ["esx"] : fw === "qbcore" ? ["qbcore"] : fw === "qbox" ? ["qbox"] : ["qbox", "qbcore", "esx"];

  const steps: RoadmapStep[] = [];
  let phase = 1;

  // Phase 1: Foundation (skip for experienced with running server)
  if (status === "not_started" || status === "private") {
    steps.push(
      { phase, phaseTitle: "Foundation", title: "Choose and set up your VPS", description: "Get a Linux VPS with at least 4GB RAM and install the FiveM server artifacts", estimatedDays: scaleDays(2, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["winscp", "git", "txadmin"], lessonUrl: quLink("lessons/git-localhost-to-vps"), lessonLabel: "Localhost to VPS with Git" },
      { phase, phaseTitle: "Foundation", title: fwTitle ? `Install ${fwLabel} framework` : "Install your framework", description: `Set up ${fwLabel} with a clean database and configure your server.cfg`, estimatedDays: scaleDays(3, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: fwTools, lessonUrl: quLink("lessons/frameworks"), lessonLabel: "Frameworks: QBCore, ESX and Qbox" },
      { phase, phaseTitle: "Foundation", title: "Configure txAdmin", description: "Set up txAdmin for server management, backups, and monitoring", estimatedDays: scaleDays(1, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["txadmin", "cfxportal", "7zip"], lessonUrl: quLink("lessons/artifacts-txadmin"), lessonLabel: "Artifacts, txAdmin, recipe" },
    );
    phase++;
  }

  // Phase 2: Core scripts
  steps.push(
    { phase, phaseTitle: "Core Scripts", title: "Install essential scripts", description: "Add the dependency spine first (ox_lib, oxmysql, inventory), then core gameplay scripts", estimatedDays: scaleDays(5, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["ox_lib", "oxmysql", "ox_inventory"], lessonUrl: quLink("server/stack-dependencies"), lessonLabel: "The dependency spine" },
    { phase, phaseTitle: "Core Scripts", title: "Test and fix conflicts", description: "Start the server locally, test every script, fix any resource conflicts or errors", estimatedDays: scaleDays(3, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["txadmin", "fivem-docs"], lessonUrl: quLink("lessons/connect-restart"), lessonLabel: "Connect, restart, read console" },
    { phase, phaseTitle: "Core Scripts", title: "Configure script settings", description: "Customize prices, job payouts, spawn points, and gameplay balance for your vision", estimatedDays: scaleDays(3, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["vscode", "mariadb"], lessonUrl: quLink("lessons/server-cfg"), lessonLabel: "server.cfg and dependencies" },
  );
  phase++;

  // Phase 3: Polish & identity
  steps.push(
    { phase, phaseTitle: "Server Identity", title: "Create your server branding", description: "Design a logo, loading screen, and Discord server for your community", estimatedDays: scaleDays(3, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["discord", "vscode"], lessonUrl: quLink("server/concept-scope"), lessonLabel: "Concept and scope" },
    { phase, phaseTitle: "Server Identity", title: "Build custom content", description: "Add custom MLOs, vehicles, or clothing to make your server stand out", estimatedDays: scaleDays(5, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["fivem-docs", "ox_target"], lessonUrl: quLink("server/resources-assets"), lessonLabel: "Resources and assets" },
  );
  phase++;

  // Phase 4: Launch
  steps.push(
    { phase, phaseTitle: "Launch", title: "Whitelist and beta testing", description: "Invite 5-10 trusted testers to find bugs and give feedback before public launch", estimatedDays: scaleDays(5, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["txadmin", "discord"], lessonUrl: quLink("server/qa-launch"), lessonLabel: "QA and launch" },
    { phase, phaseTitle: "Launch", title: "Go public on server lists", description: "Update artifacts, submit to FiveM server lists, and announce on your Discord", estimatedDays: scaleDays(2, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["cfxportal", "txadmin"], lessonUrl: quLink("lessons/shipping"), lessonLabel: "Shipping: launch checklist" },
  );
  phase++;

  // Phase 5: Growth
  steps.push(
    { phase, phaseTitle: "Growth & Revenue", title: "Set up Tebex monetization", description: "Create a Tebex store for priority queue, custom cars, and cosmetic perks", estimatedDays: scaleDays(3, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["tebex"], lessonUrl: "/resources/tebex-store-setup", lessonLabel: "Tebex Store Setup Guide" },
    { phase, phaseTitle: "Growth & Revenue", title: "Build your staff team", description: "Recruit 2-3 moderators, set up staff tools and escalation rules", estimatedDays: scaleDays(4, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["txadmin", "discord"], lessonUrl: quLink("server/staff-permissions"), lessonLabel: "Staff and permissions" },
    { phase, phaseTitle: "Growth & Revenue", title: "Community events and retention", description: "Run weekly events, create an applications system, and build regular player routines", estimatedDays: scaleDays(7, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["discord"], lessonUrl: "/learn/how-to-get-players-fivem-server", lessonLabel: "How to get players" },
  );

  return { title, summary, steps };
}

/* ─── Developer templates ─────────────────────────────────── */

function developerRoadmap(answers: IntakeAnswers, mult: number): {
  title: string;
  summary: string;
  steps: RoadmapStep[];
} {
  const fw = answers.framework ?? "undecided";
  const fwLabel = fw === "esx" ? "ESX" : fw === "qbcore" ? "QBCore" : fw === "qbox" ? "QBox" : "FiveM";
  const coding = answers.coding_level ?? "none";

  let title: string;
  let summary: string;

  if (coding === "none" || coding === "basic") {
    title = `Your ${fwLabel} Script Developer Path`;
    summary = `You're learning to code for FiveM — this plan starts with Lua fundamentals and builds up to writing real scripts that you can use on your server or sell on Tebex.`;
  } else {
    title = `Your Advanced ${fwLabel} Development Plan`;
    summary = `You already know the basics. This plan focuses on advanced patterns, NUI interfaces, ox_lib integration, and building scripts that are sellable on Tebex.`;
  }

  const fwTools: ToolId[] =
    fw === "esx" ? ["esx"] : fw === "qbcore" ? ["qbcore"] : fw === "qbox" ? ["qbox"] : ["qbox", "qbcore", "esx"];

  const steps: RoadmapStep[] = [];
  let phase = 1;

  // Phase 1: Lua fundamentals (skip for intermediate+)
  if (coding === "none" || coding === "basic") {
    steps.push(
      { phase, phaseTitle: "Lua Fundamentals", title: "Learn Lua basics", description: "Variables, functions, tables, loops, and string manipulation in Lua", estimatedDays: scaleDays(5, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["lua", "vscode", "vscode-luals"], lessonUrl: quLink("lessons/first-line-of-lua"), lessonLabel: "Your first line of Lua" },
      { phase, phaseTitle: "Lua Fundamentals", title: "Understand FiveM natives", description: "Learn how FiveM natives work, client vs server side, and the resource manifest", estimatedDays: scaleDays(4, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["natives", "cfxnatives", "vscode-cfxlua"], lessonUrl: quLink("lessons/natives-toolbox"), lessonLabel: "FiveM natives: the toolbox" },
      { phase, phaseTitle: "Lua Fundamentals", title: "Set up your dev environment", description: "Install VS Code with Lua extensions, set up a local FiveM test server", estimatedDays: scaleDays(2, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["vscode", "vscode-luals", "vscode-cfxlua"], lessonUrl: quLink("lessons/vscode-fivem-setup"), lessonLabel: "Set up VS Code for FiveM" },
    );
    phase++;
  }

  // Phase 2: Framework integration
  steps.push(
    { phase, phaseTitle: `${fwLabel} Integration`, title: `Learn ${fwLabel} structure`, description: `Understand ${fwLabel} events, callbacks, player data, and the inventory system`, estimatedDays: scaleDays(5, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: fwTools, lessonUrl: quLink("lessons/frameworks"), lessonLabel: "Frameworks: QBCore, ESX and Qbox" },
    { phase, phaseTitle: `${fwLabel} Integration`, title: "Build your first resource", description: "Create a simple command-based script with client-server communication", estimatedDays: scaleDays(4, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["vscode", "git"], lessonUrl: quLink("lessons/anatomy-of-a-resource"), lessonLabel: "Anatomy of a resource" },
    { phase, phaseTitle: `${fwLabel} Integration`, title: "Database integration", description: "Learn oxmysql queries: SELECT, INSERT, UPDATE and how to store persistent data", estimatedDays: scaleDays(3, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["mariadb", "heidisql", "oxmysql"], lessonUrl: quLink("lessons/sql-from-zero"), lessonLabel: "SQL from zero: oxmysql" },
  );
  phase++;

  // Phase 3: Advanced patterns
  steps.push(
    { phase, phaseTitle: "Advanced Patterns", title: "NUI interfaces", description: "Build in-game HTML/CSS/JS UIs that communicate with your Lua scripts via NUI messages", estimatedDays: scaleDays(7, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["nodejs", "vscode"], lessonUrl: quLink("lessons/nui-from-scratch"), lessonLabel: "NUI from scratch" },
    { phase, phaseTitle: "Advanced Patterns", title: "ox_lib integration", description: "Use ox_lib for modern UI elements, callbacks, and shared utilities", estimatedDays: scaleDays(4, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["ox", "ox_lib"], lessonUrl: quLink("lessons/ox-lib-notifications-ui"), lessonLabel: "ox_lib: notifications and UI" },
    { phase, phaseTitle: "Advanced Patterns", title: "Exports and bridge patterns", description: "Make your scripts framework-agnostic using exports and bridge modules", estimatedDays: scaleDays(4, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["fivem-docs", "lua"], lessonUrl: quLink("lessons/exports"), lessonLabel: "Exports across resources" },
  );
  phase++;

  // Phase 4: Ship it
  steps.push(
    { phase, phaseTitle: "Build & Ship", title: "Build a complete script", description: "Create a polished, configurable script with documentation and error handling", estimatedDays: scaleDays(10, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["github", "git", "vscode"], lessonUrl: quLink("lessons/mini-banking-capstone"), lessonLabel: "Mini banking capstone" },
    { phase, phaseTitle: "Build & Ship", title: "Testing and optimization", description: "Test on multiple frameworks, profile performance, fix edge cases", estimatedDays: scaleDays(5, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["txadmin", "fivem-docs"], lessonUrl: quLink("lessons/performance-resmon"), lessonLabel: "Performance and profiling" },
    { phase, phaseTitle: "Build & Ship", title: "Package for Tebex", description: "Write a README, create preview images, set up escrow, and list on Tebex", estimatedDays: scaleDays(3, mult), linkedCourseSlug: null, linkedProductSlug: null, status: "pending", toolIds: ["tebex", "github"], lessonUrl: "/resources/tebex-store-setup", lessonLabel: "Tebex Store Setup Guide" },
  );

  return { title, summary, steps };
}

/* ─── Route handler ───────────────────────────────────────── */

// POST /api/intake/roadmap — generate personalized roadmap from templates
export async function POST(req: NextRequest) {
  const session = await getSession();
  const userId = session?.user?.id ?? null;

  let body: { intakeId: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 },
    );
  }

  const { intakeId } = body;
  if (!intakeId || typeof intakeId !== "string") {
    return NextResponse.json(
      { error: "intakeId is required" },
      { status: 400 },
    );
  }

  try {
    // Fetch intake
    const intake = await db.intakeResponse.findUnique({
      where: { id: intakeId },
      include: { roadmap: { select: { id: true } } },
    });

    if (!intake) {
      return NextResponse.json(
        { error: "Intake not found" },
        { status: 404 },
      );
    }

    // Authorization: if intake has a userId, only that user can generate
    if (intake.userId && userId && intake.userId !== userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 },
      );
    }

    // Don't regenerate if roadmap already exists
    if (intake.roadmap) {
      const existing = await db.personalizedRoadmap.findUnique({
        where: { intakeId },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "Roadmap not found" },
          { status: 404 },
        );
      }
      let steps = [];
      let warnings: string[] = [];
      try { steps = JSON.parse(existing.stepsJson); } catch { /* empty */ }
      try { warnings = JSON.parse(existing.warningsJson); } catch { /* empty */ }
      return NextResponse.json({
        id: existing.id,
        title: existing.title,
        summary: existing.summary,
        steps,
        warnings,
        generatedAt: existing.generatedAt,
        lastRegenAt: existing.lastRegenAt,
      });
    }

    // Parse intake responses into a lookup
    let responsesArray: Array<{ questionId: string; answer: string }> = [];
    try {
      responsesArray = JSON.parse(intake.responses);
    } catch {
      return NextResponse.json(
        { error: "Invalid intake data" },
        { status: 400 },
      );
    }

    const answers: IntakeAnswers = {};
    for (const r of responsesArray) {
      (answers as Record<string, string>)[r.questionId] = r.answer;
    }

    // Generate roadmap from templates based on path. Legacy "entrepreneur"
    // input is normalized to "developer" — Tebex monetization is now a developer module.
    const rawPath = intake.derivedPath ?? answers.goal ?? "server_owner";
    const path = rawPath === "developer" || rawPath === "entrepreneur"
      ? normalizePath(rawPath)
      : "server_owner";
    const mult = timeMultiplier(answers.time);

    let roadmapData: { title: string; summary: string; steps: RoadmapStep[] };

    switch (path) {
      case "developer":
        roadmapData = developerRoadmap(answers, mult);
        break;
      default:
        roadmapData = serverOwnerRoadmap(answers, mult);
        break;
    }

    const warnings = generateWarnings(answers);

    // Save roadmap.
    //
    // T1.9: slaStartedAt starts Elite's "roadmap within 48h of onboarding"
    // clock here, because finishing intake IS the onboarding act the promise is
    // measured from. It is set only for signed-in members: an anonymous intake
    // has nobody to deliver a kickoff to, and counting those would invent
    // breaches out of leads who never bought.
    const roadmap = await db.personalizedRoadmap.create({
      data: {
        userId,
        intakeId,
        title: roadmapData.title,
        summary: roadmapData.summary,
        stepsJson: JSON.stringify(roadmapData.steps),
        warningsJson: JSON.stringify(warnings),
        slaStartedAt: userId ? new Date() : null,
      },
    });

    return NextResponse.json({
      id: roadmap.id,
      title: roadmap.title,
      summary: roadmap.summary,
      steps: roadmapData.steps,
      warnings,
      generatedAt: roadmap.generatedAt,
      lastRegenAt: roadmap.lastRegenAt,
    }, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "unknown";
    console.error("[roadmap] generation failed:", msg);
    return NextResponse.json(
      { error: "Failed to generate roadmap" },
      { status: 500 },
    );
  }
}

