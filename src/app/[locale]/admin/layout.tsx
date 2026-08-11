import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/permissions";
import AdminShell, { type AdminUser } from "./AdminShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  if (!session) {
    redirect("/");
  }

  const user: AdminUser = {
    name: session.user?.name || session.user?.username || "Admin",
    image: session.user?.image || session.user?.avatarUrl || null,
    role: session.role === "admin" ? "Owner" : (session.role ?? "Staff"),
  };

  return <AdminShell user={user}>{children}</AdminShell>;
}

