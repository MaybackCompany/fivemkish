/** Client-safe compatibility contract for the retired lead-upsell flow. */
export interface LeadUpsellTarget {
  targetSlug: string;
  originalCents: number;
  upsellCents: number;
}

export interface LeadUpsellCopy {
  headline: string;
  subhead: string;
}

export const LEAD_UPSELL_MAP: Record<string, LeadUpsellTarget> = {};
export const LEAD_UPSELL_COPY: Record<string, LeadUpsellCopy> = {};

export function getUpsellForPath(
  _pathTag: string | null | undefined,
): LeadUpsellTarget | null {
  void _pathTag;
  return null;
}

export const getUpsellMapEntry = getUpsellForPath;

export function getUpsellCopy(
  _pathTag: string | null | undefined,
): LeadUpsellCopy | null {
  void _pathTag;
  return null;
}
