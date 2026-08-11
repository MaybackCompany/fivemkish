import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { requireAdmin } from "@/lib/permissions";

// Allowed MIME types and their valid extensions
const ALLOWED_MIMES: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/gif": ["gif"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
};

// Blocked extensions that should never be uploaded (defense-in-depth)
const BLOCKED_EXTENSIONS = new Set([
  "exe", "bat", "cmd", "com", "msi", "scr", "pif", "vbs", "js", "wsh", "wsf",
  "ps1", "sh", "cgi", "pl", "jar", "app", "action", "command", "inf", "reg",
  // Script-capable file types (stored XSS prevention)
  "html", "htm", "svg", "xml", "xhtml", "xsl", "shtml", "mhtml",
]);

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  // Validate MIME type against allowlist
  if (!ALLOWED_MIMES[file.type]) {
    return NextResponse.json(
      { error: `File type ${file.type} is not allowed. Accepted: ${Object.keys(ALLOWED_MIMES).join(", ")}` },
      { status: 400 },
    );
  }

  // Block dangerous executable extensions (defense-in-depth)
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (BLOCKED_EXTENSIONS.has(ext)) {
    return NextResponse.json(
      { error: `File type .${ext} is not allowed for security reasons.` },
      { status: 400 }
    );
  }

  // 50MB limit (generous for video/presentation files)
  if (file.size > 50 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large. Max 50MB." }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  // Generate unique filename — sanitize extension to alphanumeric only
  const safeExt = (ext || "bin").replace(/[^a-z0-9]/gi, "").slice(0, 10) || "bin";
  const filename = `${randomUUID()}.${safeExt}`;

  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadsDir, { recursive: true });

  const filePath = path.join(uploadsDir, filename);
  await writeFile(filePath, buffer);

  // Return the public URL
  const url = `/uploads/${filename}`;
  return NextResponse.json({ url, filename });
}

