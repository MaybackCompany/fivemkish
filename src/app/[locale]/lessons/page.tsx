import { redirect } from "next/navigation";
import { localizedPath } from "@/lib/member-navigation";

// The old written-guides Library is retired. Its written content now lives in
// the FiveM School (/school), so the /lessons entry point permanently redirects
// there. The Classroom (videos) is a separate section and is untouched.
export default async function LibraryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(localizedPath(locale, "/school"));
}

