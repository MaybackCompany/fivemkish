const SLUG_COVERS: Record<string, string> = {
  "best-fivem-anticheat-2026": "/images/blog/fivem-anticheat-guide.webp",
  "cfx-keymaster-portal-guide": "/images/blog/make-fivem-server-public-connectivity.webp",
  "how-to-install-esx-legacy-server": "/images/blog/esx-vs-qbcore-vs-qbox-which-fivem-framework.webp",
  "how-to-install-ox-inventory": "/images/blog/fivem-inventory-systems-compared.webp",
  "how-to-install-qbcore-server": "/images/blog/qbcore-server-setup-guide.webp",
  "qbox-server-setup-guide": "/images/blog/qbox-framework-explained.webp",
  "txadmin-setup-guide-fivem": "/images/blog/how-to-install-txadmin-fivem.webp",
};

const CATEGORY_COVERS: Record<string, string> = {
  compatibility: "/images/blog/audit-fivem-script-compatibility-before-launch.webp",
  community: "/images/blog/discord-setup-checklist-fivem-communities.webp",
  development: "/images/blog/how-to-troubleshoot-fivem-resource-conflicts.webp",
  frameworks: "/images/blog/qbcore-vs-qbox-vs-esx-framework-fit.webp",
  growth: "/images/blog/how-to-advertise-fivem-server.webp",
  guides: "/images/blog/7-day-fivem-server-launch-playbook.webp",
  hosting: "/images/blog/fivem-vps-vs-dedicated-hosting.webp",
  security: "/images/blog/fivem-anticheat-guide.webp",
};

const DEFAULT_COVER = "/images/blog/how-to-make-a-fivem-server-2026.webp";

export function blogEditorialImage({
  image,
  slug,
  category,
}: {
  image?: string | null;
  slug: string;
  category?: string | null;
}): string {
  if (image && !image.includes("/og?") && !image.includes("/api/og")) return image;
  return SLUG_COVERS[slug] ?? CATEGORY_COVERS[(category ?? "").trim().toLowerCase()] ?? DEFAULT_COVER;
}
