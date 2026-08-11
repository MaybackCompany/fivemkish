import { requireAdmin } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { CouponsClient } from "./CouponsClient";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");

  return <CouponsClient />;
}

