import { NextResponse } from "next/server";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { follows, profiles } from "@/lib/db/schema";

export async function GET() {
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const creators = await db.select({
    username: profiles.username,
    displayName: profiles.displayName,
    category: profiles.category,
    location: profiles.location,
    followerCount: count(follows.followerId),
  }).from(profiles)
    .leftJoin(follows, eq(follows.creatorId, profiles.userId))
    .where(eq(profiles.isPublic, true))
    .groupBy(profiles.userId)
    .orderBy(desc(count(follows.followerId)), desc(profiles.createdAt))
    .limit(50);
  return NextResponse.json({
    leaderboard: creators.map((creator, index) => ({ ...creator, rank: index + 1 })),
    metric: "FOLLOWERS",
  });
}
