import { handleApplicationPost } from "@/lib/enterprise/http";

export async function POST(request: Request) {
  return handleApplicationPost(request, "canonical", "coaching");
}
