import { NextResponse } from "next/server";
import { and, count, eq, isNull, or } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { creatorPostReactions, creatorPosts, follows, profiles, userPreferences } from "@/lib/db/schema";
import { demoModeEnabled, getDemoPost, getDemoProfile, setDemoPostReaction } from "@/lib/demo-store";

type Context = { params: Promise<{ id: string }> };

async function accessiblePost(postId: string, viewerId: string) {
  if (!db) return null;
  const [post] = await db.select({ id: creatorPosts.id, authorId: creatorPosts.authorId })
    .from(creatorPosts).innerJoin(profiles, eq(profiles.userId, creatorPosts.authorId))
    .leftJoin(userPreferences, eq(userPreferences.userId, creatorPosts.authorId))
    .where(and(eq(creatorPosts.id, postId), eq(creatorPosts.isHidden, false), eq(profiles.isPublic, true),
      or(eq(userPreferences.activityVisible, true), isNull(userPreferences.userId)))).limit(1);
  if (!post) return null;
  if (post.authorId === viewerId) return post;
  const [follow] = await db.select({ creatorId: follows.creatorId }).from(follows)
    .where(and(eq(follows.followerId, viewerId), eq(follows.creatorId, post.authorId))).limit(1);
  return follow ? post : null;
}

export async function POST(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  if (!db && demoModeEnabled) { const post=getDemoPost(id); if(!post||!getDemoProfile(post.authorId)?.isPublic)return NextResponse.json({error:"This creator update is unavailable."},{status:404}); return NextResponse.json({...setDemoPostReaction(id,session.user.id,true),mode:"DEMO"}); }
  if (!db) return NextResponse.json({error:"Reactions are unavailable."},{status:503});
  if (!await accessiblePost(id, session.user.id)) return NextResponse.json({ error: "This creator update is unavailable." }, { status: 404 });
  await db.insert(creatorPostReactions).values({ postId: id, userId: session.user.id, reaction: "LIKE" })
    .onConflictDoNothing();
  const [total] = await db.select({ value: count() }).from(creatorPostReactions).where(eq(creatorPostReactions.postId, id));
  return NextResponse.json({ isReacted: true, reactionCount: total.value }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { id } = await params;
  if (!db && demoModeEnabled) { const post=getDemoPost(id); if(!post||!getDemoProfile(post.authorId)?.isPublic)return NextResponse.json({error:"This creator update is unavailable."},{status:404}); return NextResponse.json({...setDemoPostReaction(id,session.user.id,false),mode:"DEMO"}); }
  if (!db) return NextResponse.json({error:"Reactions are unavailable."},{status:503});
  if (!await accessiblePost(id, session.user.id)) return NextResponse.json({ error: "This creator update is unavailable." }, { status: 404 });
  await db.delete(creatorPostReactions).where(and(
    eq(creatorPostReactions.postId, id), eq(creatorPostReactions.userId, session.user.id),
  ));
  const [total] = await db.select({ value: count() }).from(creatorPostReactions).where(eq(creatorPostReactions.postId, id));
  return NextResponse.json({ isReacted: false, reactionCount: total.value }, { headers: { "Cache-Control": "private, no-store" } });
}
