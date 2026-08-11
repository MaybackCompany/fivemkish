import type { SlotStatus } from "@/lib/xray-slots";

export interface HomeV3Availability {
  slotStatus: SlotStatus;
  capacityCopy: string;
  checkoutHref: string;
  checkupHref: string;
}

