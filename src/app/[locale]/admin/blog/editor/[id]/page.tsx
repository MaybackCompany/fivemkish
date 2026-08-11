export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import EditorView from "../EditorView";
import { toArticleFull } from "../editor-model";

// Editor view route. Auth is enforced by the blog layout (requireAdmin).
// "new" opens an empty draft (POST on first save); any other id loads the
// article server-side and hands the exact BlogAdminClient editing shape to
// the client.

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function BlogEditorPage({ params }: PageProps) {
  const { id } = await params;
  if (id === "new") return <EditorView initial={null} />;

  const row = await db.blogArticle.findUnique({ where: { id } });
  if (!row) notFound();

  return <EditorView initial={toArticleFull(row)} />;
}

