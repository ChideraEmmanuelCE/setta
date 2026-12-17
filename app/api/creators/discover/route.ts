import { NextRequest, NextResponse } from "next/server";
import { and, count, desc, eq, ilike, or } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { follows, profiles, users } from "@/lib/db/schema";

export async function GET(request: NextRequest) {
  if (!db) return NextResponse.json({ error: "Creator discovery is temporarily unavailable." }, { status: 503 });

  const session = await auth();
  const params = request.nextUrl.searchParams;
  const query = (params.get("q") || "").trim().slice(0, 48);
  const category = (params.get("category") || "").trim().slice(0, 32);
  const followingOnly = params.get("following") === "true";
  if (followingOnly && !session?.user?.id) return NextResponse.json({ error: "Sign in to see creators you follow." }, { status: 401 });
  const limit = Math.min(24, Math.max(1, Number(params.get("limit")) || 12));
  const offset = Math.min(500, Math.max(0, Number(params.get("offset")) || 0));

  const filters = [
    eq(profiles.isPublic, true),
    query ? or(
      ilike(profiles.displayName, `%${query}%`),
      ilike(profiles.username, `%${query}%`),
      ilike(profiles.bio, `%${query}%`),
    ) : undefined,
    category && category !== "All" ? eq(profiles.category, category) : undefined,
    followingOnly && session?.user?.id ? eq(follows.followerId, session.user.id) : undefined,
  ];

  const [rows, categoryRows] = await Promise.all([
    db.select({
      username: profiles.username,
      displayName: profiles.displayName,
      bio: profiles.bio,
      category: profiles.category,
      location: profiles.location,
      image: users.image,
      followerCount: count(follows.followerId),
    }).from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .leftJoin(follows, eq(follows.creatorId, profiles.userId))
      .where(and(...filters))
      .groupBy(profiles.userId, users.image)
      .orderBy(desc(count(follows.followerId)), desc(profiles.createdAt))
      .limit(limit + 1)
      .offset(offset),
    db.selectDistinct({ category: profiles.category }).from(profiles)
      .where(eq(profiles.isPublic, true))
      .orderBy(profiles.category),
  ]);

  const hasMore = rows.length > limit;
  const creators = rows.slice(0, limit);
  let followedUsernames = new Set<string>();
  if (session?.user?.id && creators.length) {
    const followedRows = await db.select({ username: profiles.username })
      .from(follows)
      .innerJoin(profiles, eq(profiles.userId, follows.creatorId))
      .where(and(
        eq(follows.followerId, session.user.id),
        or(...creators.map((creator) => eq(profiles.username, creator.username))),
      ));
    followedUsernames = new Set(followedRows.map((row) => row.username));
  }

  return NextResponse.json({
    creators: creators.map((creator) => ({
      ...creator,
      isFollowing: followedUsernames.has(creator.username),
    })),
    categories: ["All", ...categoryRows.map((row) => row.category)],
    nextOffset: offset + creators.length,
    hasMore,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
