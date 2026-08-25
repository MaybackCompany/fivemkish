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
    const where: Prisma.UserWhereInput = {};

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

    // LTV is derived from completed purchases, not a User column. Aggregate only
    // userId + sum in the database, then fetch the requested page of users. This
    // avoids the former 5,000-user cap, which reported page counts for records
    // that were never scanned and produced incomplete rankings.
    const byLtv = sort === "ltv";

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
    } satisfies Prisma.UserSelect;

    if (byLtv) {
      const offset = (page - 1) * limit;
      const [total, ltvGroups] = await Promise.all([
        db.user.count({ where }),
        db.purchase.groupBy({
          by: ["userId"],
          where: { status: "completed", user: where },
          _sum: { amount: true },
          orderBy: [{ _sum: { amount: "desc" } }, { userId: "asc" }],
        }),
      ]);

      const payingSlice = ltvGroups.slice(offset, offset + limit);
      const orderedIds = payingSlice.map((group) => group.userId);
      const ltvByUser = new Map(
        payingSlice.map((group) => [group.userId, group._sum.amount ?? 0]),
      );

      // Users without any completed Purchase belong after every aggregated LTV
      // row. Fill the tail of the page without constructing a giant `notIn` list.
      const remaining = limit - orderedIds.length;
      if (remaining > 0 && offset + orderedIds.length >= ltvGroups.length) {
        const zeroOffset = Math.max(0, offset - ltvGroups.length);
        const zeroUsers = await db.user.findMany({
          where: {
            AND: [where, { purchases: { none: { status: "completed" } } }],
          },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          skip: zeroOffset,
          take: remaining,
          select: { id: true },
        });
        orderedIds.push(...zeroUsers.map((user) => user.id));
      }

      const users = orderedIds.length
        ? await db.user.findMany({
            where: { id: { in: orderedIds } },
            select: userSelect,
          })
        : [];
      const userById = new Map(users.map((user) => [user.id, user]));
      const clients = orderedIds.flatMap((id) => {
        const user = userById.get(id);
        if (!user) return [];
        return [{
          id: user.id,
          displayName: user.displayName,
          username: user.username,
          email: user.email,
          avatar: user.avatar,
          selectedPath: user.selectedPath,
          lastActiveAt: user.lastActiveAt,
          healthScore: user.healthScore,
          createdAt: user.createdAt,
          subscription: user.subscriptions[0] ?? null,
          ltv: ltvByUser.get(user.id) ?? 0,
        }];
      });

      return NextResponse.json({
        clients,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    }

    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
        select: userSelect,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.user.count({ where }),
    ]);

    const clients = users.map((user) => ({
      id: user.id,
      displayName: user.displayName,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      selectedPath: user.selectedPath,
      lastActiveAt: user.lastActiveAt,
      healthScore: user.healthScore,
      createdAt: user.createdAt,
      subscription: user.subscriptions[0] ?? null,
      ltv: 0,
    }));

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
