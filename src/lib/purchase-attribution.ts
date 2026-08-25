import { isAudiencePath } from "@/lib/audience-path";
import { parseFirstTouchMetadata } from "@/lib/attribution";
import { publicOfferNameForLegacyTier } from "@/lib/offer-pages";

interface StripeAcquisitionMetadata {
  tierSlug?: string;
  billing?: string;
  audiencePath?: string;
  path?: string;
  acquisitionSource?: string;
  intakeId?: string;
  applicationId?: string;
  utm?: string;
}

const SAFE_SOURCE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;

export function purchaseAcquisitionJson(
  metadata: StripeAcquisitionMetadata | null | undefined,
): string | null {
  if (!metadata) return null;

  const offer = metadata.tierSlug
    ? publicOfferNameForLegacyTier(metadata.tierSlug)
    : null;
  const billing = metadata.billing === "monthly" || metadata.billing === "yearly"
    ? metadata.billing
    : null;
  const audiencePath = metadata.audiencePath && isAudiencePath(metadata.audiencePath)
    ? metadata.audiencePath
    : null;
  const learningPath = metadata.path === "server_owner" || metadata.path === "developer"
    ? metadata.path
    : null;
  const acquisitionSource = metadata.acquisitionSource && SAFE_SOURCE.test(metadata.acquisitionSource)
    ? metadata.acquisitionSource
    : null;
  const intakeId = metadata.intakeId && SAFE_ID.test(metadata.intakeId)
    ? metadata.intakeId
    : null;
  const applicationId = metadata.applicationId && SAFE_ID.test(metadata.applicationId)
    ? metadata.applicationId
    : null;
  const firstTouch = parseFirstTouchMetadata(metadata.utm);

  const value = {
    ...(offer ? { offer } : {}),
    ...(billing ? { billing } : {}),
    ...(audiencePath ? { audiencePath } : {}),
    ...(learningPath ? { learningPath } : {}),
    ...(acquisitionSource ? { acquisitionSource } : {}),
    ...(intakeId ? { intakeId } : {}),
    ...(applicationId ? { applicationId } : {}),
    ...(firstTouch ? { firstTouch } : {}),
  };

  return Object.keys(value).length ? JSON.stringify(value) : null;
}
