import { unstable_cache } from "next/cache";

import { db } from "@/lib/db";
import { isPublicStorefront, serviceLabel } from "@/lib/service-catalog";
import { copyOverride } from "./storefront-presentation";

const QUALIFICATION_FALLBACK =
  "Deliverables, dependencies, acceptance checks, timing, and support are agreed in writing before work starts.";

export function publicServicePresentation<
  T extends { slug: string; title: string; description: string; outcomePromise: string },
>(service: T): T {
  const outcome = copyOverride(service.slug).outcome ?? QUALIFICATION_FALLBACK;
  return {
    ...service,
    title: serviceLabel(service.slug),
    description: outcome,
    outcomePromise: outcome,
  };
}

const loadPublicServiceRows = unstable_cache(
  () =>
    db.product.findMany({
      where: { isActive: true, membershipRequired: false, type: "service" },
      orderBy: [{ sortOrder: "asc" }, { price: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        price: true,
        outcomePromise: true,
        description: true,
        pathTag: true,
        deliveryChannel: true,
        ticketInstructions: true,
      },
    }),
  ["public-service-skus"],
  { revalidate: 300 },
);

export async function fetchPublicServiceSkus() {
  if (!process.env.DATABASE_URL) return { skus: [], available: false };

  try {
    const rows = await loadPublicServiceRows();

    return {
      skus: rows
        .filter((row) => isPublicStorefront(row.slug))
        .map(publicServicePresentation),
      available: true,
    };
  } catch {
    return { skus: [], available: false };
  }
}

export type PublicServiceSku = Awaited<ReturnType<typeof fetchPublicServiceSkus>>["skus"][number];
