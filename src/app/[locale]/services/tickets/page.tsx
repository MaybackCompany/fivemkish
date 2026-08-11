export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import TicketsClient from "./TicketsClient";

// Member support-ticket surface: never indexable (same posture as the
// classroom preview route).
export const metadata: Metadata = {
  title: "Support tickets | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default TicketsClient;

