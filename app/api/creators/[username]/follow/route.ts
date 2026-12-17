import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { follows, profiles } from "@/lib/db/schema";
import { demoFollowerCount, demoModeEnabled, followDemoCreator, getDemoProfileByUsername, isDemoFollowing, unfollowDemoCreator } from "@/lib/demo-store";

type Context = { params: Promise<{ username: string }> };

async function resolveCreator(username: string) {
  if (!db) return null;
  const [creator] = await db.select({ userId: profiles.userId, isPublic: profiles.isPublic })
    .from(profiles).where(eq(profiles.username, username.toLowerCase())).limit(1);
  return creator?.isPublic ? creator : null;
}

export async function GET(_request: Request, { params }: Context) {
  const { username } = await params;
  if (!db && demoModeEnabled) { const creator=getDemoProfileByUsername(username); if(!creator?.isPublic)return NextResponse.json({error:"Creator not found."},{status:404}); const session=await auth(); return NextResponse.json({following:session?.user?.id?isDemoFollowing(session.user.id,creator.userId):null,followerCount:demoFollowerCount(creator.userId),mode:"DEMO"}); }
  if (!db) return NextResponse.json({error:"Follow data is unavailable."},{status:503});
  const creator = await resolveCreator(username);
  if (!creator) return NextResponse.json({ error: "Creator not found." }, { status: 404 });
  const session = await auth();
  let following: boolean | null = null;
  if (session?.user?.id) {
    const [existing] = await db.select({ followerId: follows.followerId }).from(follows)
      .where(and(eq(follows.followerId, session.user.id), eq(follows.creatorId, creator.userId))).limit(1);
    following = Boolean(existing);
  }
  const [total] = await db.select({ value: count() }).from(follows).where(eq(follows.creatorId, creator.userId));
  return NextResponse.json({ following, followerCount: total.value });
}

export async function POST(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to follow creators." }, { status: 401 });
  const { username } = await params;
  if (!db && demoModeEnabled) { const creator=getDemoProfileByUsername(username); if(!creator?.isPublic)return NextResponse.json({error:"Creator not found."},{status:404}); if(creator.userId===session.user.id)return NextResponse.json({error:"You cannot follow yourself."},{status:400}); followDemoCreator(session.user.id,creator.userId); return NextResponse.json({following:true,followerCount:demoFollowerCount(creator.userId),mode:"DEMO"}); }
  if (!db) return NextResponse.json({error:"Follow service is unavailable."},{status:503});
  const creator = await resolveCreator(username);
  if (!creator) return NextResponse.json({ error: "Creator not found." }, { status: 404 });
  if (creator.userId === session.user.id) return NextResponse.json({ error: "You cannot follow yourself." }, { status: 400 });
  await db.insert(follows).values({ followerId: session.user.id, creatorId: creator.userId }).onConflictDoNothing();
  const [total] = await db.select({ value: count() }).from(follows).where(eq(follows.creatorId, creator.userId));
  return NextResponse.json({ following: true, followerCount: total.value });
}

export async function DELETE(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { username } = await params;
  if (!db && demoModeEnabled) { const creator=getDemoProfileByUsername(username); if(!creator?.isPublic)return NextResponse.json({error:"Creator not found."},{status:404}); unfollowDemoCreator(session.user.id,creator.userId); return NextResponse.json({following:false,followerCount:demoFollowerCount(creator.userId),mode:"DEMO"}); }
  if (!db) return NextResponse.json({error:"Follow service is unavailable."},{status:503});
  const creator = await resolveCreator(username);
  if (!creator) return NextResponse.json({ error: "Creator not found." }, { status: 404 });
  await db.delete(follows).where(and(eq(follows.followerId, session.user.id), eq(follows.creatorId, creator.userId)));
  const [total] = await db.select({ value: count() }).from(follows).where(eq(follows.creatorId, creator.userId));
  return NextResponse.json({ following: false, followerCount: total.value });
}
