import { NextResponse } from "next/server";
import { and, desc, eq, gte, or, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { directConversations, directMessages, notifications, profiles, userBlocks } from "@/lib/db/schema";

type Context = { params: Promise<{ id: string }> };
async function access(id: string, userId: string) {
  if (!db) return null;
  const [conversation] = await db.select().from(directConversations).where(eq(directConversations.id, id)).limit(1);
  if (!conversation || (conversation.participantOneId !== userId && conversation.participantTwoId !== userId)) return null;
  const otherId = conversation.participantOneId === userId ? conversation.participantTwoId : conversation.participantOneId;
  const [block] = await db.select().from(userBlocks).where(or(and(eq(userBlocks.blockerId, userId), eq(userBlocks.blockedId, otherId)), and(eq(userBlocks.blockerId, otherId), eq(userBlocks.blockedId, userId)))).limit(1);
  return { conversation, otherId, blocked: Boolean(block) };
}

export async function GET(_request: Request, context: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { id } = await context.params;
  const result = await access(id, session.user.id);
  if (!result) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  const receivedAt = new Date();
  await db.update(directMessages).set({ deliveredAt: receivedAt, readAt: receivedAt })
    .where(and(eq(directMessages.conversationId, id), eq(directMessages.senderId, result.otherId), sql`${directMessages.readAt} IS NULL`));
  const rows = await db.select().from(directMessages).where(eq(directMessages.conversationId, id))
    .orderBy(desc(directMessages.createdAt)).limit(60);
  const [profile] = await db.select({ username: profiles.username, displayName: profiles.displayName, isPublic: profiles.isPublic })
    .from(profiles).where(eq(profiles.userId, result.otherId)).limit(1);
  return NextResponse.json({ conversation: { id, blocked: result.blocked, creator: { username: profile?.isPublic ? profile.username : null, displayName: profile?.isPublic ? profile.displayName : "Setta player" } }, messages: rows.reverse().map((m) => ({ id: m.id, body: m.isHidden ? "This message was removed by Setta moderation." : m.body, hidden: m.isHidden, createdAt: m.createdAt, mine: m.senderId === session.user!.id, deliveredAt: m.deliveredAt, readAt: m.readAt })) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, context: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { id } = await context.params;
  const result = await access(id, session.user.id);
  if (!result) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (result.blocked) return NextResponse.json({ error: "Messaging is unavailable for this conversation." }, { status: 403 });
  const payload = await request.json().catch(() => null) as { body?: string } | null;
  const body = payload?.body?.trim();
  if (!body || body.length > 2000) return NextResponse.json({ error: "Message must be between 1 and 2,000 characters." }, { status: 400 });
  const since = new Date(Date.now() - 60_000);
  const recent = await db.select({ id: directMessages.id }).from(directMessages)
    .where(and(eq(directMessages.senderId, session.user.id), gte(directMessages.createdAt, since))).limit(20);
  if (recent.length >= 20) return NextResponse.json({ error: "Message limit reached. Try again in a minute." }, { status: 429 });
  const [saved] = await db.insert(directMessages).values({ conversationId: id, senderId: session.user.id, body }).returning();
  await db.update(directConversations).set({ updatedAt: new Date() }).where(eq(directConversations.id, id));
  await db.insert(notifications).values({ userId: result.otherId, type: "DIRECT_MESSAGE", title: "New message", body: "You have a new Setta message." });
  return NextResponse.json({ message: { id: saved.id, body: saved.body, createdAt: saved.createdAt, mine: true } }, { status: 201 });
}
