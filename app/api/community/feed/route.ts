import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { creatorPostReactions, creatorPosts, follows, profiles, userPreferences } from "@/lib/db/schema";

const postSchema = z.object({ body: z.string().trim().min(1).max(500) });

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to view your community feed." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Community feed is unavailable." }, { status: 503 });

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
      eq(profiles.isPublic, true),
      or(eq(userPreferences.activityVisible, true), isNull(userPreferences.userId)),
    ))
    .groupBy(creatorPosts.id, profiles.userId)
    .orderBy(desc(creatorPosts.createdAt)).limit(40) : [];

  const postIds = posts.map((post) => post.id);
  const viewerReactions = postIds.length ? await db.select({ postId: creatorPostReactions.postId })
    .from(creatorPostReactions).where(and(
      eq(creatorPostReactions.userId, session.user.id),
      inArray(creatorPostReactions.postId, postIds),
    )) : [];
  const reacted = new Set(viewerReactions.map((item) => item.postId));

  return NextResponse.json({
    posts: posts.map((post) => ({ ...post, reactionCount: Number(post.reactionCount), isReacted: reacted.has(post.id) })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to publish a creator update." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Community feed is unavailable." }, { status: 503 });
  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write an update of up to 500 characters." }, { status: 400 });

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
  if (!db) return NextResponse.json({ error: "Community feed is unavailable." }, { status: 503 });
  const body = await request.json().catch(() => null) as { id?: string } | null;
  if (!body?.id || !/^[0-9a-f-]{36}$/i.test(body.id)) return NextResponse.json({ error: "A valid post ID is required." }, { status: 400 });
  const [deleted] = await db.delete(creatorPosts).where(and(
    eq(creatorPosts.id, body.id), eq(creatorPosts.authorId, session.user.id),
  )).returning({ id: creatorPosts.id });
  if (!deleted) return NextResponse.json({ error: "Post not found or you do not own it." }, { status: 404 });
  return NextResponse.json({ deleted: true, id: deleted.id }, { headers: { "Cache-Control": "private, no-store" } });
}
