export const dynamic = "force-dynamic";

import DashboardView from "./DashboardView";
import { getBlogAdminData } from "./blog-admin-data";

export default async function BlogDashboardPage() {
  const { rows, stats } = await getBlogAdminData();
  return <DashboardView rows={rows} stats={stats} />;
}

