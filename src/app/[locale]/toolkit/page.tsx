export const dynamic = "force-dynamic";

import type { Metadata } from "next";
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
    "The curated toolkit for FiveM builders: server management, Tebex, developer, and AI tools selected by the FiveMCoach team.",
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
  const locked = gate.isLocked("tools");
  const tools = locked
    ? [] satisfies PublicTool[]
    : await getToolsForAudience(null, gate.entitlement.isAdmin).catch((error) => {
        console.error("[toolkit] getToolsForAudience failed; rendering empty state", error);
        return [] satisfies PublicTool[];
      });
  const defaultAudience: ToolAudience = pathToToolAudience(gate.selectedPath);

  return (
    <LockedModule
      locked={locked}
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
