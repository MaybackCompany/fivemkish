import { XRAY_SLA_DAYS } from "@/lib/xray-slots";

export interface ServiceGuarantee {
  sla: string;
  evidenceId: string;
  /**
   * LEGACY. A hardcoded English string served to all five locales.
   *
   * This is the inherited state, not a second valid option. Every entry that
   * still relies on it renders English to de, es, fr and pt-BR buyers, silently,
   * because deepMerge (src/i18n/request.ts) layers en over a missing key and
   * i18n-check cannot see a key that is absent. Read a bare `guarantee` as work
   * not yet done.
   */
  guarantee: string;
  /**
   * DESTINATION. Message key resolved through next-intl, interpolated with the
   * SLA constant, so the promise reads in the buyer's language and the deadline
   * cannot drift from the one the code measures.
   *
   * Set on the X-Ray first because it is the only entry sold with a hard
   * deadline, so a mistranslation or a stale number changes what we owe rather
   * than only how it reads. The other entries migrate one at a time; when the
   * last one has a key, `guarantee` above goes away.
   */
  guaranteeKey?: string;
  outcomeProof?: string;
}

export const SERVICE_GUARANTEES: Record<string, ServiceGuarantee> = {
  // The X-Ray is the only public service with an enforced deadline contract:
  // XRAY_SLA_DAYS is stamped onto its ticket. All other legacy SLA and
  // guarantee copy stays withheld until an equally explicit contract exists.
  "server-audit": {
    sla: `${XRAY_SLA_DAYS} days`,
    evidenceId: "server-xray-sla-contract",
    guaranteeKey: "guarantee.xray",
    guarantee: `We deliver your X-Ray within ${XRAY_SLA_DAYS} days. If we miss that, we keep working at no extra cost until it is delivered.`,
  },
};

export function getGuarantee(slug: string): ServiceGuarantee | null {
  return SERVICE_GUARANTEES[slug] ?? null;
}

/**
 * Values a localized guarantee message may interpolate.
 *
 * Lives here so no consumer has to know which service needs which number.
 * Today only the X-Ray interpolates anything; extra params are ignored by
 * next-intl, so passing this for every key is safe and stays safe as entries
 * migrate off the hardcoded English string.
 */
export const GUARANTEE_PARAMS = { days: XRAY_SLA_DAYS } as const;
