import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// ---------------------------------------------------------------------------
// One-shot export of every stored email (leads / members / buyers) to a
// private admin Discord channel via webhook. Owner-authorized.
//
// Reads DATABASE_URL from env (via --env-file). Posts a summary, inline
// chunked lines, and full CSV + TXT file attachments so nothing is truncated.
//
// Run: pnpm tsx --env-file=.env.production scripts/export-leads-to-discord.ts
// ---------------------------------------------------------------------------

const WEBHOOK = process.env.DISCORD_LEADS_WEBHOOK_URL ?? "";
if (!WEBHOOK) {
  throw new Error("DISCORD_LEADS_WEBHOOK_URL is not configured");
}

function makeClient(): PrismaClient {
  const url = new URL(process.env.DATABASE_URL!);
  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    connectionLimit: 10,
  });
  return new PrismaClient({ adapter });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Row {
  email: string;
  name: string;
  type: string; // Lead | Member | Buyer | Subscriber
  intention: string;
  date: string; // ISO date only
}

function humanLeadIntent(source: string, leadMagnet: string): string {
  const isMystery = leadMagnet.startsWith("mystery:");
  if (isMystery) {
    // mystery:<source>:<path>:<prizeId>
    const parts = leadMagnet.split(":");
    const path = parts[2] ?? "";
    const prize = parts[3] ?? "";
    return `Spin-wheel / exit-intent capture (path: ${path || "?"}, prize: ${prize || "?"})`;
  }
  const map: Record<string, string> = {
    exit_intent: "Exit-intent popup",
    time_popup: "Timed popup",
    footer_form: "Footer builder-digest form",
    blog_newsletter: "Blog newsletter",
    lead_magnet: "Lead magnet download",
    contact_form: "Contact form message",
    audit_request: "Requested an audit",
    server_checkup: "Server checkup quiz",
    quiz: "Plan quiz",
    audit: "Audit lead",
    intake: "Full intake roadmap",
    checkout_lead: "Started checkout (guest)",
    cohort_waitlist: "Cohort waitlist",
  };
  const label = map[source] ?? source;
  return leadMagnet ? `${label} (${leadMagnet})` : label;
}

async function main() {
  const db = makeClient();

  const [leads, users, purchases, subs] = await Promise.all([
    db.lead.findMany({
      select: {
        email: true,
        name: true,
        source: true,
        leadMagnet: true,
        message: true,
        stage: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.user.findMany({
      where: { email: { not: null } },
      select: {
        email: true,
        name: true,
        displayName: true,
        username: true,
        isLifetime: true,
        permissionLevel: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.purchase.findMany({
      select: {
        email: true,
        amount: true,
        currency: true,
        amountCharged: true,
        status: true,
        createdAt: true,
        product: { select: { title: true } },
        tierId: true,
        user: { select: { email: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.subscription.findMany({
      select: {
        status: true,
        interval: true,
        tierId: true,
        createdAt: true,
        user: { select: { email: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const rows: Row[] = [];

  for (const l of leads) {
    if (!l.email) continue;
    rows.push({
      email: l.email,
      name: l.name ?? "",
      type: "Lead",
      intention:
        humanLeadIntent(l.source, l.leadMagnet) +
        (l.stage && l.stage !== "new" ? ` [stage: ${l.stage}]` : "") +
        (l.message ? ` — "${l.message.slice(0, 120)}"` : ""),
      date: l.createdAt.toISOString().slice(0, 10),
    });
  }

  for (const u of users) {
    const badges = [
      u.isLifetime ? "lifetime" : null,
      u.permissionLevel > 0 ? `level ${u.permissionLevel}` : null,
    ].filter(Boolean);
    rows.push({
      email: u.email!,
      name: u.name ?? u.displayName ?? u.username ?? "",
      type: "Member",
      intention: `Registered account${badges.length ? ` (${badges.join(", ")})` : ""}`,
      date: u.createdAt.toISOString().slice(0, 10),
    });
  }

  for (const p of purchases) {
    const email = p.email ?? p.user?.email ?? "";
    if (!email) continue;
    const item = p.product?.title ?? (p.tierId ? `tier:${p.tierId}` : "unknown item");
    const amt = (p.amountCharged || p.amount) / 100;
    rows.push({
      email,
      name: p.user?.name ?? "",
      type: "Buyer",
      intention: `Purchased ${item} — ${amt.toFixed(2)} ${p.currency} [${p.status}]`,
      date: p.createdAt.toISOString().slice(0, 10),
    });
  }

  for (const s of subs) {
    const email = s.user?.email ?? "";
    if (!email) continue;
    rows.push({
      email,
      name: s.user?.name ?? "",
      type: "Subscriber",
      intention: `Subscription tier:${s.tierId} — ${s.status} (${s.interval})`,
      date: s.createdAt.toISOString().slice(0, 10),
    });
  }

  await db.$disconnect();

  // Counts by type
  const counts = rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.type] = (acc[r.type] ?? 0) + 1;
    return acc;
  }, {});
  const uniqueEmails = new Set(rows.map((r) => r.email.toLowerCase())).size;

  // ── Build CSV ──
  const esc = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  const csv = [
    "email,name,type,intention,date",
    ...rows.map((r) => [r.email, r.name, r.type, r.intention, r.date].map(esc).join(",")),
  ].join("\n");

  // ── Build readable TXT ──
  const txt = rows
    .map((r) => `${r.email}\t| ${r.name || "-"}\t| ${r.type}\t| ${r.intention}\t| ${r.date}`)
    .join("\n");

  // ── Post summary ──
  const summary =
    `**📥 Email export — ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC**\n` +
    `Total rows: **${rows.length}** · unique emails: **${uniqueEmails}**\n` +
    Object.entries(counts)
      .map(([k, v]) => `• ${k}: ${v}`)
      .join("\n") +
    `\nFull data attached (CSV + TXT). Inline lines below.`;

  await postText(summary);

  // ── Post inline chunked lines ──
  const lines = rows.map(
    (r) => `${r.email} | ${r.name || "-"} | ${r.type} | ${r.intention} | ${r.date}`,
  );
  let buf: string[] = [];
  let size = 0;
  for (const line of lines) {
    if (size + line.length > 1700 && buf.length) {
      await postText("```\n" + buf.join("\n") + "\n```");
      await sleep(500);
      buf = [];
      size = 0;
    }
    buf.push(line);
    size += line.length + 1;
  }
  if (buf.length) {
    await postText("```\n" + buf.join("\n") + "\n```");
    await sleep(500);
  }

  // ── Post file attachments ──
  await postFiles([
    { name: "emails-export.csv", content: csv },
    { name: "emails-export.txt", content: txt },
  ]);

  console.log(
    `Posted ${rows.length} rows (${uniqueEmails} unique) to Discord. Counts: ${JSON.stringify(counts)}`,
  );
}

async function postText(content: string): Promise<void> {
  // Discord hard cap 2000 chars per message
  const body = content.length > 2000 ? content.slice(0, 1990) + "\n…" : content;
  const res = await fetch(WEBHOOK, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: body, allowed_mentions: { parse: [] } }),
  });
  if (res.status === 429) {
    const j = (await res.json()) as { retry_after?: number };
    await sleep(((j.retry_after ?? 1) + 0.2) * 1000);
    return postText(content);
  }
  if (!res.ok) {
    console.error("postText failed:", res.status, await res.text());
  }
}

async function postFiles(files: Array<{ name: string; content: string }>): Promise<void> {
  const form = new FormData();
  form.append(
    "payload_json",
    JSON.stringify({ content: "Full export files:", allowed_mentions: { parse: [] } }),
  );
  files.forEach((f, i) => {
    form.append(`files[${i}]`, new Blob([f.content], { type: "text/plain" }), f.name);
  });
  const res = await fetch(WEBHOOK, { method: "POST", body: form });
  if (!res.ok) {
    console.error("postFiles failed:", res.status, await res.text());
  }
}

main().catch((err) => {
  console.error("Export failed:", err);
  process.exit(1);
});

