import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { creatorPostComments, creatorPosts, follows, profiles, userPreferences } from "@/lib/db/schema";

type Context = { params: Promise<{ id: string }> };
const commentSchema = z.object({ body: z.string().trim().min(1).max(300) });

async function accessiblePost(postId: string, viewerId: string) {
  if (!db) return null;
  const [post] = await db.select({ id: creatorPosts.id, authorId: creatorPosts.authorId })
    .from(creatorPosts).innerJoin(profiles, eq(profiles.userId, creatorPosts.authorId))
    .leftJoin(userPreferences, eq(userPreferences.userId, creatorPosts.authorId))
    .where(and(
      eq(creatorPosts.id, postId), eq(profiles.isPublic, true),
      or(eq(userPreferences.activityVisible, true), isNull(userPreferences.userId)),
    )).limit(1);
  if (!post) return null;
  if (post.authorId === viewerId) return post;
  const [follow] = await db.select({ creatorId: follows.creatorId }).from(follows)
    .where(and(eq(follows.followerId, viewerId), eq(follows.creatorId, post.authorId))).limit(1);
  return follow ? post : null;
}

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Comments are unavailable." }, { status: 503 });
  const { id } = await params;
  const post = await accessiblePost(id, session.user.id);
  if (!post) return NextResponse.json({ error: "This creator update is unavailable." }, { status: 404 });
  const comments = await db.select({
    id: creatorPostComments.id, body: creatorPostComments.body, createdAt: creatorPostComments.createdAt,
    username: profiles.username, displayName: profiles.displayName,
  }).from(creatorPostComments)
    .innerJoin(profiles, eq(profiles.userId, creatorPostComments.authorId))
    .leftJoin(userPreferences, eq(userPreferences.userId, creatorPostComments.authorId))
    .where(and(eq(creatorPostComments.postId, id), eq(profiles.isPublic, true),
      or(eq(userPreferences.activityVisible, true), isNull(userPreferences.userId))))
    .orderBy(desc(creatorPostComments.createdAt)).limit(30);
  return NextResponse.json({ comments }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Comments are unavailable." }, { status: 503 });
  const { id } = await params;
  const post = await accessiblePost(id, session.user.id);
  if (!post) return NextResponse.json({ error: "This creator update is unavailable." }, { status: 404 });
  const [commenterProfile] = await db.select({ userId: profiles.userId }).from(profiles)
    .leftJoin(userPreferences, eq(userPreferences.userId, profiles.userId))
    .where(and(eq(profiles.userId, session.user.id), eq(profiles.isPublic, true),
      or(eq(userPreferences.activityVisible, true), isNull(userPreferences.userId)))).limit(1);
  if (!commenterProfile) return NextResponse.json({ error: "Make your creator profile public and enable activity visibility before commenting." }, { status: 403 });
  const parsed = commentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write a comment of up to 300 characters." }, { status: 400 });
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const [recent] = await db.select({ value: count() }).from(creatorPostComments)
    .where(and(eq(creatorPostComments.authorId, session.user.id), gte(creatorPostComments.createdAt, tenMinutesAgo)));
  if ((recent?.value ?? 0) >= 20) return NextResponse.json({ error: "You have reached the comment limit. Try again shortly." }, { status: 429 });
  const [comment] = await db.insert(creatorPostComments).values({
    postId: id, authorId: session.user.id, body: parsed.data.body,
  }).returning({ id: creatorPostComments.id, body: creatorPostComments.body, createdAt: creatorPostComments.createdAt });
  const [profile] = await db.select({ username: profiles.username, displayName: profiles.displayName })
    .from(profiles).where(eq(profiles.userId, session.user.id)).limit(1);
  return NextResponse.json({ comment: { ...comment, ...profile } }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
