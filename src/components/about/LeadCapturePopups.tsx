"use client";

import { MysteryOfferPopup } from "./MysteryLeadCapture";

interface LeadCapturePopupsProps {
  isAuthenticated?: boolean;
}

/**
 * Client boundary wrapper for the consultative lead capture offer.
 * One mystery offer can appear per session via exit intent or page dwell.
 */
export function LeadCapturePopups({ isAuthenticated = false }: LeadCapturePopupsProps) {
  return <MysteryOfferPopup isAuthenticated={isAuthenticated} />;
}

