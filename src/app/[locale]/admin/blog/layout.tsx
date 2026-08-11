export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/permissions";
import { db } from "@/lib/db";
import { blogFontVars } from "@/lib/blog-fonts";
import BlogOsShell from "./BlogOsShell";
import "./blog-os.css";

// Blog OS layout. The generic admin chrome (top nav) from
// src/app/[locale]/admin/layout.tsx stays above this shell; the .blogos
// root breaks out of the parent <main> container full-bleed (see blog-os.css)
// so the shell owns everything below the admin header.

export default async function BlogOsLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  if (!session) {
    redirect("/");
  }

  const [articleCount, settings] = await Promise.all([
    db.blogArticle.count(),
    db.blogSettings.findUnique({ where: { id: "default" } }).catch(() => null),
  ]);

  return (
    <BlogOsShell
      articleCount={articleCount}
      brandName={settings?.blogName || "FiveM Coach"}
      fontClass={blogFontVars}
    >
      {children}
    </BlogOsShell>
  );
}

