export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import TicketsIdClient from "./TicketsIdClient";

// Member ticket detail: never indexable (same posture as /services/tickets).
export const metadata: Metadata = {
  title: "Support ticket | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default TicketsIdClient;

