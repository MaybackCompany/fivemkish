export const dynamic = "force-dynamic";

import ArticlesView from "./ArticlesView";
import { getBlogAdminData } from "../blog-admin-data";

// Articles manager view. ?new=1 (sidebar / dashboard CTA) creates a draft via
// the existing POST endpoint and jumps straight into the editor.

interface PageProps {
  searchParams: Promise<{ new?: string }>;
}

export default async function BlogArticlesPage({ searchParams }: PageProps) {
  const [{ rows }, sp] = await Promise.all([getBlogAdminData(), searchParams]);
  return <ArticlesView initialArticles={rows} autoNew={sp.new === "1"} />;
}

