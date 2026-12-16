import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { directConversationActivity, directConversations, userBlocks } from "@/lib/db/schema";

type Context = { params: Promise<{ id: string }> };

async function getParticipant(conversationId: string, userId: string) {
  if (!db) return null;
  const [conversation] = await db.select().from(directConversations)
    .where(eq(directConversations.id, conversationId)).limit(1);
  if (!conversation || (conversation.participantOneId !== userId && conversation.participantTwoId !== userId)) return null;
  const otherId = conversation.participantOneId === userId ? conversation.participantTwoId : conversation.participantOneId;
  const [block] = await db.select({ blockerId: userBlocks.blockerId }).from(userBlocks)
    .where(and(eq(userBlocks.blockerId, userId), eq(userBlocks.blockedId, otherId))).limit(1);
  const [reverseBlock] = await db.select({ blockerId: userBlocks.blockerId }).from(userBlocks)
    .where(and(eq(userBlocks.blockerId, otherId), eq(userBlocks.blockedId, userId))).limit(1);
  return { otherId, blocked: Boolean(block || reverseBlock) };
}

export async function GET(_request: Request, context: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { id } = await context.params;
  const participant = await getParticipant(id, session.user.id);
  if (!participant) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (participant.blocked) return NextResponse.json({ online: false, typing: false });
  const now = new Date();
  const [activity] = await db.select().from(directConversationActivity)
    .where(and(eq(directConversationActivity.conversationId, id), eq(directConversationActivity.userId, participant.otherId))).limit(1);
  const online = Boolean(activity && activity.lastSeenAt.getTime() > now.getTime() - 45_000);
  const typing = Boolean(online && activity?.typingUntil && activity.typingUntil > now);
  return NextResponse.json({ online, typing }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, context: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { id } = await context.params;
  const participant = await getParticipant(id, session.user.id);
  if (!participant) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  if (participant.blocked) return NextResponse.json({ error: "Activity is unavailable for this conversation." }, { status: 403 });
  const payload = await request.json().catch(() => null) as { typing?: boolean } | null;
  const now = new Date();
  await db.insert(directConversationActivity).values({
    conversationId: id,
    userId: session.user.id,
    lastSeenAt: now,
    typingUntil: payload?.typing === true ? new Date(now.getTime() + 5_000) : null,
  }).onConflictDoUpdate({
    target: [directConversationActivity.conversationId, directConversationActivity.userId],
    set: {
      lastSeenAt: now,
      ...(typeof payload?.typing === "boolean" ? { typingUntil: payload.typing ? new Date(now.getTime() + 5_000) : null } : {}),
    },
  });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
