import { NextResponse } from "next/server";
import { count, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { follows, profiles, users } from "@/lib/db/schema";
import { demoModeEnabled, listDemoProfiles, getDemoUser } from "@/lib/demo-store";

export async function GET() {
  if (!db && demoModeEnabled) { const leaderboard=listDemoProfiles().map(profile=>({username:profile.username,image:getDemoUser(profile.userId)?.image??null,displayName:profile.displayName,category:profile.category,location:profile.location,followerCount:0})).map((creator,index)=>({...creator,rank:index+1})); return NextResponse.json({leaderboard,metric:"FOLLOWERS",mode:"DEMO"}); }
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const creators = await db.select({
    username: profiles.username,
    image: users.image,
    displayName: profiles.displayName,
    category: profiles.category,
    location: profiles.location,
    followerCount: count(follows.followerId),
  }).from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .leftJoin(follows, eq(follows.creatorId, profiles.userId))
    .where(eq(profiles.isPublic, true))
    .groupBy(profiles.userId, users.image)
    .orderBy(desc(count(follows.followerId)), desc(profiles.createdAt))
    .limit(50);
  return NextResponse.json({
    leaderboard: creators.map((creator, index) => ({ ...creator, rank: index + 1 })),
    metric: "FOLLOWERS",
  });
}
