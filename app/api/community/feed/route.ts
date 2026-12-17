import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, inArray, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { creatorPostComments, creatorPostReactions, creatorPosts, follows, profiles, userPreferences } from "@/lib/db/schema";
import { createDemoPost, deleteDemoPost, demoModeEnabled, getDemoProfile, listDemoPosts } from "@/lib/demo-store";

const postSchema = z.object({ body: z.string().trim().min(1).max(500) });

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to view your community feed." }, { status: 401 });
  if (!db && demoModeEnabled) { const posts=listDemoPosts().slice(0,40).map(post=>({id:post.id,body:post.body,createdAt:post.createdAt,authorId:post.authorId,username:post.profile?.username??"setta_player",displayName:post.profile?.displayName??"Setta player",category:post.profile?.category??"Entertainment",reactionCount:0,commentCount:0,isReacted:false})); return NextResponse.json({posts,hasMore:false,nextCursor:null,mode:"DEMO"}); }
  if (!db) return NextResponse.json({ error: "Community feed is unavailable." }, { status: 503 });

  const params = new URL(request.url).searchParams;
  const cursorParts = (params.get("before") || "").split("|");
  const cursorDate = cursorParts.length === 2 ? new Date(cursorParts[0]) : null;
  const cursorId = cursorParts[1];
  const validCursor = cursorDate && !Number.isNaN(cursorDate.getTime()) && /^[0-9a-f-]{36}$/i.test(cursorId || "") ? cursorDate : null;

  const followed = await db.select({ userId: follows.creatorId }).from(follows)
    .innerJoin(profiles, eq(profiles.userId, follows.creatorId))
    .leftJoin(userPreferences, eq(userPreferences.userId, follows.creatorId))
    .where(and(
      eq(follows.followerId, session.user.id),
      eq(profiles.isPublic, true),
      or(eq(userPreferences.activityVisible, true), isNull(userPreferences.userId)),
    ));
  const authorIds = Array.from(new Set([session.user.id, ...followed.map((row) => row.userId)]));
  const posts = authorIds.length ? await db.select({
    id: creatorPosts.id, body: creatorPosts.body, createdAt: creatorPosts.createdAt,
    authorId: creatorPosts.authorId, username: profiles.username, displayName: profiles.displayName,
    category: profiles.category, reactionCount: count(creatorPostReactions.userId),
  }).from(creatorPosts)
    .innerJoin(profiles, eq(profiles.userId, creatorPosts.authorId))
    .leftJoin(userPreferences, eq(userPreferences.userId, creatorPosts.authorId))
    .leftJoin(creatorPostReactions, eq(creatorPostReactions.postId, creatorPosts.id))
    .where(and(
      inArray(creatorPosts.authorId, authorIds),
      eq(creatorPosts.isHidden, false),
      eq(profiles.isPublic, true),
      or(eq(userPreferences.activityVisible, true), isNull(userPreferences.userId)),
      validCursor ? or(lt(creatorPosts.createdAt, validCursor), and(eq(creatorPosts.createdAt, validCursor), lt(creatorPosts.id, cursorId!))) : undefined,
    ))
    .groupBy(creatorPosts.id, profiles.userId)
    .orderBy(desc(creatorPosts.createdAt), desc(creatorPosts.id)).limit(41) : [];
  const hasMore = posts.length > 40;
  const pagePosts = posts.slice(0, 40);

  const postIds = pagePosts.map((post) => post.id);
  const [commentCounts, viewerReactions] = postIds.length ? await Promise.all([
    db.select({ postId: creatorPostComments.postId, value: count() }).from(creatorPostComments)
      .where(inArray(creatorPostComments.postId, postIds)).groupBy(creatorPostComments.postId),
    db.select({ postId: creatorPostReactions.postId }).from(creatorPostReactions).where(and(
      eq(creatorPostReactions.userId, session.user.id), inArray(creatorPostReactions.postId, postIds),
    )),
  ]) : [[], []];
  const reacted = new Set(viewerReactions.map((item) => item.postId));
  const commentCountByPost = new Map(commentCounts.map((item) => [item.postId, item.value]));

  return NextResponse.json({
    posts: pagePosts.map((post) => ({ ...post, reactionCount: Number(post.reactionCount), commentCount: commentCountByPost.get(post.id) ?? 0, isReacted: reacted.has(post.id) })),
    hasMore,
    nextCursor: hasMore && pagePosts.length ? `${pagePosts[pagePosts.length - 1].createdAt.toISOString()}|${pagePosts[pagePosts.length - 1].id}` : null,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to publish a creator update." }, { status: 401 });
  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write an update of up to 500 characters." }, { status: 400 });
  if (!db && demoModeEnabled) { const profile=getDemoProfile(session.user.id); if(!profile?.isPublic)return NextResponse.json({error:"Make your creator profile public before posting."},{status:403}); const post=createDemoPost(session.user.id,parsed.data.body); return NextResponse.json({post:{...post,username:profile.username,displayName:profile.displayName,category:profile.category,reactionCount:0,commentCount:0,isReacted:false},mode:"DEMO"},{status:201}); }
  if (!db) return NextResponse.json({error:"Community feed requires a database outside demo mode."},{status:503});

  const [profile] = await db.select({ isPublic: profiles.isPublic }).from(profiles)
    .leftJoin(userPreferences, eq(userPreferences.userId, profiles.userId))
    .where(and(
      eq(profiles.userId, session.user.id),
      eq(profiles.isPublic, true),
      or(eq(userPreferences.activityVisible, true), isNull(userPreferences.userId)),
    )).limit(1);
  if (!profile) return NextResponse.json({ error: "Make your creator profile public and enable activity visibility before posting." }, { status: 403 });

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [recent] = await db.select({ value: count() }).from(creatorPosts)
    .where(and(eq(creatorPosts.authorId, session.user.id), gte(creatorPosts.createdAt, hourAgo)));
  if ((recent?.value ?? 0) >= 5) return NextResponse.json({ error: "You can publish up to 5 creator updates per hour." }, { status: 429 });

  const [post] = await db.insert(creatorPosts).values({ authorId: session.user.id, body: parsed.data.body })
    .returning({ id: creatorPosts.id, body: creatorPosts.body, createdAt: creatorPosts.createdAt });
  return NextResponse.json({ post: { ...post, authorId: session.user.id, reactionCount: 0, isReacted: false } }, {
    status: 201, headers: { "Cache-Control": "private, no-store" },
  });
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => null) as { id?: string } | null;
  if (!body?.id || !/^[0-9a-f-]{36}$/i.test(body.id)) return NextResponse.json({ error: "A valid post ID is required." }, { status: 400 });
  if (!db && demoModeEnabled) return deleteDemoPost(session.user.id,body.id)?NextResponse.json({deleted:true,id:body.id,mode:"DEMO"}):NextResponse.json({error:"Post not found or you do not own it."},{status:404});
  if (!db) return NextResponse.json({error:"Community feed requires a database outside demo mode."},{status:503});
  const [deleted] = await db.delete(creatorPosts).where(and(
    eq(creatorPosts.id, body.id), eq(creatorPosts.authorId, session.user.id),
  )).returning({ id: creatorPosts.id });
  if (!deleted) return NextResponse.json({ error: "Post not found or you do not own it." }, { status: 404 });
  return NextResponse.json({ deleted: true, id: deleted.id }, { headers: { "Cache-Control": "private, no-store" } });
}
