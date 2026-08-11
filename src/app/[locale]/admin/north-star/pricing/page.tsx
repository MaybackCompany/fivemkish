import { PricingPreviewClient } from "../_components/PricingPreviewClient";
import {
  NORTH_STAR_DEFAULT_HELP_BY_AUDIENCE,
  type NorthStarAudience,
  type NorthStarHelpLevel,
} from "@/lib/north-star-preview/config";

function parseAudience(value: string | string[] | undefined): NorthStarAudience {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate === "developer" || candidate === "store" ? candidate : "server";
}

function parseHelpLevel(
  value: string | string[] | undefined,
  audience: NorthStarAudience,
): NorthStarHelpLevel {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (
    candidate === "plan" ||
    candidate === "independent" ||
    candidate === "guided" ||
    candidate === "advisory" ||
    candidate === "implementation"
  ) {
    return candidate;
  }
  return NORTH_STAR_DEFAULT_HELP_BY_AUDIENCE[audience];
}

export default async function NorthStarPricingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const audience = parseAudience(query.path);
  return (
    <PricingPreviewClient
      initialAudience={audience}
      initialHelpLevel={parseHelpLevel(query.help, audience)}
    />
  );
}

