import { requireAdmin } from "@/lib/permissions";
import { redirect } from "next/navigation";
import { MessagingClient } from "./MessagingClient";

export const dynamic = "force-dynamic";

export default async function AdminMessagingPage() {
  const session = await requireAdmin();
  if (!session) redirect("/");

  return <MessagingClient adminEmail={session.user.email ?? ""} />;
}

