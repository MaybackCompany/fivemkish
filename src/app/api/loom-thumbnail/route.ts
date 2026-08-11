import { NextRequest, NextResponse } from "next/server";

// Minimal LRU cache — no external dependencies
class LRUCache<K, V> {
  private cache = new Map<K, V>();
  constructor(private maxSize: number) {}

  get(key: K): V | undefined {
    const value = this.cache.get(key);
    if (value !== undefined) {
      // Move to end (most recently used)
      this.cache.delete(key);
      this.cache.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      // Delete oldest (first) entry
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) this.cache.delete(firstKey);
    }
    this.cache.set(key, value);
  }
}

// LRU-bounded cache for Loom thumbnail URLs (max 200 entries)
const cache = new LRUCache<string, { url: string; expires: number }>(200);
const CACHE_TTL = 1000 * 60 * 60 * 24; // 24 hours

// GET /api/loom-thumbnail?id=<loomVideoId>
// Returns a redirect to the actual Loom thumbnail image
export async function GET(req: NextRequest) {
  const loomId = req.nextUrl.searchParams.get("id");
  if (!loomId || !/^[a-zA-Z0-9]+$/.test(loomId)) {
    return NextResponse.json({ error: "Invalid Loom ID" }, { status: 400 });
  }

  // Check cache
  const cached = cache.get(loomId);
  if (cached && cached.expires > Date.now()) {
    return NextResponse.redirect(cached.url);
  }

  try {
    const res = await fetch(
      `https://www.loom.com/v1/oembed?url=https://www.loom.com/share/${loomId}`
    );

    if (!res.ok) {
      return NextResponse.json({ error: "Loom video not found" }, { status: 404 });
    }

    const data = await res.json();
    const thumbnail: string | undefined = data.thumbnail_url;

    if (!thumbnail) {
      return NextResponse.json({ error: "No thumbnail available" }, { status: 404 });
    }

    // Cache the resolved URL
    cache.set(loomId, { url: thumbnail, expires: Date.now() + CACHE_TTL });

    // Fetch the image and proxy it (avoids ORB issues)
    const imgRes = await fetch(thumbnail);
    if (!imgRes.ok) {
      return NextResponse.redirect(thumbnail);
    }

    const imgBuffer = await imgRes.arrayBuffer();
    const contentType = imgRes.headers.get("content-type") || "image/gif";

    return new NextResponse(imgBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch Loom thumbnail" }, { status: 502 });
  }
}

