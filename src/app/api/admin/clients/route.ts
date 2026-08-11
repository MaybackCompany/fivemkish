import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/clients — list clients with search, filter, sort
export async function GET(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const search = url.searchParams.get("search") ?? "";
    const tier = url.searchParams.get("tier"); // "pro" | "elite" | etc
    const path = url.searchParams.get("path"); // "server_owner" | "developer"
    const health = url.searchParams.get("health"); // "at_risk" (<30) | "healthy" (>=60) | "warning" (30-59)
    const sort = url.searchParams.get("sort") ?? "recent"; // "recent" | "ltv" | "health" | "name"
    const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit") ?? "25", 10)));

    // Build where clause
    const where: Record<string, unknown> = {};

    if (search) {
      // SQLite LIKE is case-insensitive for ASCII by default
      const term = search.trim();
      where.OR = [
        { displayName: { contains: term } },
        { username: { contains: term } },
        { email: { contains: term } },
      ];
    }

    if (path) {
      where.selectedPath = path;
    }

    if (tier) {
      where.subscriptions = {
        some: {
          status: { in: ["active", "trialing"] },
          tier: { slug: tier },
        },
      };
    }

    if (health === "at_risk") {
      where.healthScore = { lt: 30 };
    } else if (health === "warning") {
      where.healthScore = { gte: 30, lt: 60 };
    } else if (health === "healthy") {
      where.healthScore = { gte: 60 };
    }

    // Build orderBy
    let orderBy: Record<string, string> = { createdAt: "desc" };
    if (sort === "name") orderBy = { displayName: "asc" };
    else if (sort === "health") orderBy = { healthScore: "asc" };
    // LTV sort handled post-query since it's computed (see byLtv below)

    // LTV is derived from purchases, not a DB column, so it can't be sorted at
    // the DB level. For the LTV sort we fetch the full matching set (capped),
    // sort it in memory, then slice the page — every other sort stays on
    // efficient DB-level pagination.
    const byLtv = sort === "ltv";
    const LTV_SCAN_CAP = 5000;

    const userSelect = {
      id: true,
      displayName: true,
      username: true,
      email: true,
      avatar: true,
      selectedPath: true,
      lastActiveAt: true,
      healthScore: true,
      createdAt: true,
      subscriptions: {
        where: { status: { in: ["active", "trialing", "past_due"] } },
        take: 1,
        select: {
          status: true,
          interval: true,
          cancelAtPeriodEnd: true,
          tier: { select: { name: true, slug: true } },
        },
      },
      purchases: {
        where: { status: "completed" },
        select: { amount: true },
      },
    } satisfies Prisma.UserSelect;

    // LTV path scans the full set (capped) for in-memory sort; others paginate.
    const pagination: { skip?: number; take: number } = byLtv
      ? { take: LTV_SCAN_CAP }
      : { skip: (page - 1) * limit, take: limit };

    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
        select: userSelect,
        orderBy,
        ...pagination,
      }),
      db.user.count({ where }),
    ]);

    // Compute LTV per user
    const computed = users.map((u) => {
      const purchaseLtv = u.purchases.reduce((sum, p) => sum + p.amount, 0);
      return {
        id: u.id,
        displayName: u.displayName,
        username: u.username,
        email: u.email,
        avatar: u.avatar,
        selectedPath: u.selectedPath,
        lastActiveAt: u.lastActiveAt,
        healthScore: u.healthScore,
        createdAt: u.createdAt,
        subscription: u.subscriptions[0] ?? null,
        ltv: purchaseLtv,
      };
    });

    // For the LTV sort, sort the full set then slice the requested page in memory.
    const clients = byLtv
      ? [...computed].sort((a, b) => b.ltv - a.ltv).slice((page - 1) * limit, (page - 1) * limit + limit)
      : computed;

    return NextResponse.json({
      clients,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "unknown";
    console.error("[admin/clients] fetch failed:", msg);
    return NextResponse.json(
      { error: "Failed to fetch clients" },
      { status: 500 },
    );
  }
}

