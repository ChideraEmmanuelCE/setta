import { NextResponse } from "next/server";
import { and, desc, eq, gte, isNull, or } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { directConversations, directMessages, profiles, userBlocks, notifications } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to view messages." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const userId = session.user.id;
  const rows = await db.select().from(directConversations)
    .where(or(eq(directConversations.participantOneId, userId), eq(directConversations.participantTwoId, userId)))
    .orderBy(desc(directConversations.updatedAt)).limit(50);
  const conversations = [];
  for (const row of rows) {
    const otherId = row.participantOneId === userId ? row.participantTwoId : row.participantOneId;
    const blocked = await db.select({ blockerId: userBlocks.blockerId }).from(userBlocks)
      .where(or(and(eq(userBlocks.blockerId, userId), eq(userBlocks.blockedId, otherId)), and(eq(userBlocks.blockerId, otherId), eq(userBlocks.blockedId, userId)))).limit(1);
    if (blocked.length) continue;
    await db.update(directMessages).set({ deliveredAt: new Date() })
      .where(and(eq(directMessages.conversationId, row.id), eq(directMessages.senderId, otherId), isNull(directMessages.deliveredAt)));
    const [profile] = await db.select({ username: profiles.username, displayName: profiles.displayName, isPublic: profiles.isPublic })
      .from(profiles).where(eq(profiles.userId, otherId)).limit(1);
    const [last] = await db.select().from(directMessages).where(eq(directMessages.conversationId, row.id))
      .orderBy(desc(directMessages.createdAt)).limit(1);
    const unread = await db.select({ id: directMessages.id }).from(directMessages)
      .where(and(eq(directMessages.conversationId, row.id), eq(directMessages.senderId, otherId), isNull(directMessages.readAt)));
    conversations.push({ id: row.id, updatedAt: row.updatedAt, creator: { username: profile?.isPublic ? profile.username : null, displayName: profile?.isPublic ? profile.displayName : "Setta player" }, lastMessage: last ? { body: last.isHidden ? "Message removed by moderation." : last.body, createdAt: last.createdAt, mine: last.senderId === userId } : null, unreadCount: unread.length });
  }
  return NextResponse.json({ conversations }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to send a message." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const body = await request.json().catch(() => null) as { username?: string; body?: string } | null;
  const username = body?.username?.trim().toLowerCase();
  const message = body?.body?.trim();
  if (!username || !message || message.length > 2000) return NextResponse.json({ error: "A creator username and message (1–2,000 characters) are required." }, { status: 400 });
  const [target] = await db.select({ userId: profiles.userId, username: profiles.username, displayName: profiles.displayName, isPublic: profiles.isPublic })
    .from(profiles).where(eq(profiles.username, username)).limit(1);
  if (!target?.isPublic) return NextResponse.json({ error: "That public creator could not be found." }, { status: 404 });
  const userId = session.user.id;
  if (target.userId === userId) return NextResponse.json({ error: "You cannot message yourself." }, { status: 400 });
  const blocked = await db.select({ blockerId: userBlocks.blockerId }).from(userBlocks)
    .where(or(and(eq(userBlocks.blockerId, userId), eq(userBlocks.blockedId, target.userId)), and(eq(userBlocks.blockerId, target.userId), eq(userBlocks.blockedId, userId)))).limit(1);
  if (blocked.length) return NextResponse.json({ error: "Messaging is unavailable for this account." }, { status: 403 });
  const since = new Date(Date.now() - 60_000);
  const recent = await db.select({ id: directMessages.id }).from(directMessages)
    .where(and(eq(directMessages.senderId, userId), gte(directMessages.createdAt, since))).limit(20);
  if (recent.length >= 20) return NextResponse.json({ error: "Message limit reached. Try again in a minute." }, { status: 429 });
  const [one, two] = [userId, target.userId].sort();
  let [conversation] = await db.select().from(directConversations)
    .where(and(eq(directConversations.participantOneId, one), eq(directConversations.participantTwoId, two))).limit(1);
  if (!conversation) {
    const [created] = await db.insert(directConversations).values({ participantOneId: one, participantTwoId: two }).onConflictDoNothing().returning();
    conversation = created ?? (await db.select().from(directConversations).where(and(eq(directConversations.participantOneId, one), eq(directConversations.participantTwoId, two))).limit(1))[0];
  }
  const [saved] = await db.insert(directMessages).values({ conversationId: conversation.id, senderId: userId, body: message }).returning();
  await db.update(directConversations).set({ updatedAt: new Date() }).where(eq(directConversations.id, conversation.id));
  await db.insert(notifications).values({ userId: target.userId, type: "DIRECT_MESSAGE", title: "New message", body: "You have a new Setta message." });
  return NextResponse.json({ conversationId: conversation.id, message: { id: saved.id, body: saved.body, createdAt: saved.createdAt, senderId: userId } }, { status: 201 });
}
