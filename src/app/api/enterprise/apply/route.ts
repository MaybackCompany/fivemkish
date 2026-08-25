import type { NextRequest } from "next/server";
import { handleEnterprisePost } from "@/lib/enterprise/http";

// POST /api/enterprise/apply — submit enterprise application
export async function POST(request: NextRequest) {
  return handleEnterprisePost(request, "canonical");
}
