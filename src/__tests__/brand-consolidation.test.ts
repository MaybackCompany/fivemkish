import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

/**
 * Brand consolidation, enforced.
 *
 * Two separate failures on 2026-08-08, both invisible to review:
 *
 * 1. FOUR Discord invites were live in the repo and the most-used one,
 *    `discord.gg/quasaruniversity`, was DEAD. It sat behind /go/discord, in
 *    NEXT_PUBLIC_DISCORD_INVITE, in the JSON-LD sameAs and in 14 on-site CTAs,
 *    so every "join the Discord" button was broken. Nothing noticed because a
 *    dead invite still returns a 301 from discord.gg — only the API says
 *    `{"message":"Unknown Invite","code":10006}`.
 *
 * 2. The footer shipped `quasar-academy-footer.webp`, a wordmark that literally
 *    reads "Academy", on every page — while the brand decision is that Academy
 *    is a private logged-in vault and never a public name.
 *
 * So: one invite, defined once, and no Academy branding on shipped surfaces.
 * Historical references stay — "formerly known as Quasar University" is an
 * entity-consolidation signal that helps search engines merge the names, and
 * deleting it would slow the very consolidation this file exists to protect.
 */

const ROOT = join(__dirname, "..");
const SKIP_DIRS = new Set(["generated", "node_modules"]);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(join(ROOT, dir))) {
    if (SKIP_DIRS.has(entry)) continue;
    const rel = `${dir}/${entry}`;
    if (statSync(join(ROOT, rel)).isDirectory()) sourceFiles(rel, out);
    else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) out.push(rel);
  }
  return out;
}

const FILES = sourceFiles(".");

/** The single definition site. Everything else imports DISCORD_INVITE_URL. */
const INVITE_SOURCE = "./lib/brand.ts";

/**
 * Quasar Store is a real, separate entity (guild 1042987309198483607) and a
 * legitimate sameAs. It is NOT a join target: role grants are written to
 * DISCORD_GUILD_ID 1314332305233281165, so a buyer sent there never gets their
 * member role. Allowed as an entity link, never as a CTA.
 */
const ENTITY_LINK = "https://discord.gg/quasarstore";

describe("brand consolidation", () => {
  it("the invite scanner detects an invite (known positive)", () => {
    // A zero-finding scan is not evidence until it has found something.
    const pattern = /discord\.gg\/[A-Za-z0-9]+/;
    expect(pattern.test('href="https://discord.gg/someInvite123"')).toBe(true);
    expect(pattern.test('href="https://example.com/x"')).toBe(false);
    // And the real source file must still contain the definition it guards.
    expect(readFileSync(join(ROOT, INVITE_SOURCE), "utf8")).toMatch(/discord\.gg\/[A-Za-z0-9]+/);
  });

  it("defines the Discord invite in exactly one place", () => {
    const offenders: string[] = [];
    for (const rel of FILES) {
      if (rel === INVITE_SOURCE) continue;
      const src = readFileSync(join(ROOT, rel), "utf8");
      src.split("\n").forEach((line, i) => {
        if (!/discord\.gg\/[A-Za-z0-9]+/.test(line)) return;
        if (line.includes(ENTITY_LINK)) return;
        offenders.push(`  ${rel}:${i + 1}: ${line.trim().slice(0, 110)}`);
      });
    }
    expect(
      offenders.join("\n"),
      "Import DISCORD_INVITE_URL from @/lib/brand instead of writing an invite literal. " +
        "One of these went dead once and every CTA broke silently.",
    ).toBe("");
  });

  it("ships no Academy branding on public surfaces", () => {
    // Deliberate historical references, kept on purpose. Each is a statement
    // ABOUT the former name, not a use OF it.
    const HISTORICAL = new Set([
      "./app/[locale]/(marketing)/company-information/page.tsx", // "Formerly known as", FAQ
      "./lib/brand.ts", // SAME_AS legacy domains + the invite rationale
      "./lib/legacy-redirects.ts", // legacy path tables
      "./proxy.ts", // legacy-host 301 handler
      "./lib/markdown.ts", // legacy host allowed in link rewriting
      "./lib/tool-registry.ts", // comment explaining a repointed URL
      "./data/testimonials.ts", // provenance comment on real quotes
      "./app/[locale]/(marketing)/learn-fivem/page.tsx", // comment: old site 301s here
      "./app/[locale]/classroom/[slug]/course-viewer/RichBlocks.tsx", // design lineage comment
      // R.quasarAcademy is the LITERAL name of a live Discord role in guild
      // 1314332305233281165 (the base "any member" role). The comment describes
      // external reality; renaming it here would make the code wrong. Renaming
      // the role itself is an owner action in Discord, not a repo change.
      "./lib/discord-roles.ts",
    ]);

    const offenders: string[] = [];
    for (const rel of FILES) {
      if (HISTORICAL.has(rel)) continue;
      const src = readFileSync(join(ROOT, rel), "utf8");
      src.split("\n").forEach((line, i) => {
        // hello@quasaruniversity.com is the verified Resend sending domain.
        // Migrating it is DNS-first with mail-delivery risk and is tracked as
        // its own decision, so it is out of scope here rather than silently
        // grandfathered into the branding rule.
        const l = line.replace(/hello@quasaruniversity\.com/g, "");
        if (/Quasar Academy|quasaracademy\.dev|quasar-academy/i.test(l)) {
          offenders.push(`  ${rel}:${i + 1}: ${l.trim().slice(0, 110)}`);
        }
      });
    }
    expect(
      offenders.join("\n"),
      "Academy is a private logged-in vault, never a public name. Historical " +
        'references ("formerly known as") belong in the allowlist above.',
    ).toBe("");
  });
});

