export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { type PublicTool, type ToolAudience } from "@/lib/tools-config";
import { getToolsForAudience } from "@/lib/tools-query";
import { pathToToolAudience } from "@/lib/user-path";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import { LockedModule } from "@/components/access/LockedModule";
import { UpsellBanner } from "@/components/access/UpsellBanner";
import { viewerGateOrSignIn } from "@/components/access/gate";
import { ToolsClient } from "./ToolsClient";
import { localePathPrefix } from "@/i18n/config";

// The Tools hub sits behind the member auth-wall (see src/proxy.ts), so it is
// kept out of the search index.
export const metadata: Metadata = {
  title: "Tools | FiveM Coach",
  description:
    "The curated toolkit for FiveM builders: server management, Tebex, developer, and AI tools, vetted by Quasar.",
  robots: NOINDEX_ROBOTS,
};

export default async function ToolsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // The Toolkit hub is the `tools` module: open to Basic+ members, locked
  // (visible + upsell) for no-membership / 1:1-only viewers.
  const gate = await viewerGateOrSignIn(locale, `${localePathPrefix(locale)}/toolkit`);

  // Default-select the audience tab that matches the viewer's chosen persona.
  // pathToToolAudience normalizes legacy/null paths, so this never throws.
  const session = await getSession();
  let defaultAudience: ToolAudience = "server_owner";
  if (session?.user?.id) {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { selectedPath: true },
    });
    defaultAudience = pathToToolAudience(user?.selectedPath ?? null);
  }

  // Unified read: pulls every published tool source (external tools, downloadable
  // templates, doc links) from the Tool model in display order. The migration
  // adding the Tool.kind/downloadUrl columns may be UNAPPLIED on the live DB, in
  // which case the select 500s. Mirror the dashboard's degrade-to-empty pattern:
  // log server-side and fall back to an empty list so the tasteful empty state
  // renders instead of an error page.
  let tools: PublicTool[] = [];
  try {
    tools = await getToolsForAudience();
  } catch (error) {
    console.error("[toolkit] getToolsForAudience failed; rendering empty state", error);
    tools = [];
  }

  return (
    <LockedModule
      locked={gate.isLocked("tools")}
      title="The Toolkit is a member feature"
      upsell={<UpsellBanner {...gate.upsellFor("tools")} />}
    >
      <ToolsClient
        locale={locale}
        tools={tools}
        defaultAudience={defaultAudience}
      />
    </LockedModule>
  );
}

