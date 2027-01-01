import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { follows, profiles, users } from "@/lib/db/schema";

type Context = { params: Promise<{ creatorId: string }> };

async function resolveCreator(value: string) {
  if (!db) return null;
  const [byId] = await db.select({ id: users.id }).from(users).where(eq(users.id, value)).limit(1);
  if (byId) return byId;
  const [byUsername] = await db.select({ userId: profiles.userId, isPublic: profiles.isPublic })
    .from(profiles).where(eq(profiles.username, value.toLowerCase())).limit(1);
  return byUsername?.isPublic ? { id: byUsername.userId } : null;
}

export async function GET(_request: Request, { params }: Context) {
  if (!db) return NextResponse.json({ error: "Follow data is unavailable." }, { status: 503 });
  const { creatorId } = await params;
  const creator = await resolveCreator(creatorId);
  if (!creator) return NextResponse.json({ error: "Creator not found." }, { status: 404 });
  const session = await auth();
  let following: boolean | null = null;
  if (session?.user?.id) {
    const [existing] = await db.select({ followerId: follows.followerId }).from(follows)
      .where(and(eq(follows.followerId, session.user.id), eq(follows.creatorId, creator.id))).limit(1);
    following = Boolean(existing);
  }
  const [total] = await db.select({ value: count() }).from(follows).where(eq(follows.creatorId, creator.id));
  return NextResponse.json({ following, followerCount: total.value });
}

export async function POST(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to follow creators." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Follow service is unavailable." }, { status: 503 });
  const { creatorId } = await params;
  const creator = await resolveCreator(creatorId);
  if (!creator) return NextResponse.json({ error: "Creator not found." }, { status: 404 });
  if (creator.id === session.user.id) return NextResponse.json({ error: "You cannot follow yourself." }, { status: 400 });
  await db.insert(follows).values({ followerId: session.user.id, creatorId: creator.id }).onConflictDoNothing();
  const [total] = await db.select({ value: count() }).from(follows).where(eq(follows.creatorId, creator.id));
  return NextResponse.json({ following: true, followerCount: total.value });
}

export async function DELETE(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Follow service is unavailable." }, { status: 503 });
  const { creatorId } = await params;
  const creator = await resolveCreator(creatorId);
  if (!creator) return NextResponse.json({ error: "Creator not found." }, { status: 404 });
  await db.delete(follows).where(and(eq(follows.followerId, session.user.id), eq(follows.creatorId, creator.id)));
  const [total] = await db.select({ value: count() }).from(follows).where(eq(follows.creatorId, creator.id));
  return NextResponse.json({ following: false, followerCount: total.value });
}
