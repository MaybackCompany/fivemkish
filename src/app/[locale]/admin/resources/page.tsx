export const dynamic = "force-dynamic";

import { db } from "@/lib/db";
import ResourcesClient from "./ResourcesClient";

export default async function AdminResourcesPage() {
  const [resources, categories] = await Promise.all([
    db.resource.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "desc" }],
      include: { category: true },
    }),
    db.resourceCategory.findMany({ orderBy: { position: "asc" } }),
  ]);

  // Serialize Date fields for the client component.
  return (
    <ResourcesClient
      initialResources={JSON.parse(JSON.stringify(resources))}
      categories={JSON.parse(JSON.stringify(categories))}
    />
  );
}

