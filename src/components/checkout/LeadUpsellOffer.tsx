interface LeadUpsellOfferProps {
  sourceProductId: string;
  pathTag: string | null;
  purchaseCreatedAt: string;
  outcomePromise: string;
  ticketInstructions: string;
}

/** Retired until a target SKU has an approved public offer and fulfillment contract. */
export default function LeadUpsellOffer(_props: LeadUpsellOfferProps) {
  void _props;
  return null;
}
