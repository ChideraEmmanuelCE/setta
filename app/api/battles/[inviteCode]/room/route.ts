import { NextResponse } from "next/server";
import { and, asc, count, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { battleEvents, battleParticipants, battles, profiles } from "@/lib/db/schema";

type Context = { params: Promise<{ inviteCode: string }> };

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("START") }),
  z.object({ action: z.literal("END") }),
  z.object({ action: z.literal("CHAT"), body: z.string().trim().min(1).max(240) }),
  z.object({ action: z.literal("REACTION"), body: z.enum(["CLAP", "FIRE", "HEART", "GG"]) }),
]);

export async function GET(_request: Request, { params }: Context) {
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to enter this battle room." }, { status: 401 });
  const { inviteCode } = await params;
  let [battle] = await db.select({
    id: battles.id, inviteCode: battles.inviteCode, title: battles.title, game: battles.game,
    format: battles.format, durationMinutes: battles.durationMinutes, status: battles.status,
    hostId: battles.hostId, startsAt: battles.startsAt, endsAt: battles.endsAt,
  }).from(battles).where(eq(battles.inviteCode, inviteCode.toUpperCase())).limit(1);
  if (!battle) return NextResponse.json({ error: "Battle room not found." }, { status: 404 });

  if (battle.status === "LIVE" && battle.startsAt && Date.now() >= battle.startsAt.getTime() + battle.durationMinutes * 60_000) {
    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(battles).where(eq(battles.id, battle.id)).for("update").limit(1);
      if (current?.status === "LIVE" && current.startsAt && Date.now() >= current.startsAt.getTime() + current.durationMinutes * 60_000) {
        const endedAt = new Date();
        await tx.update(battles).set({ status: "COMPLETED", endsAt: endedAt }).where(eq(battles.id, current.id));
        await tx.insert(battleEvents).values({ battleId: current.id, userId: null, eventType: "SYSTEM", body: "The scheduled battle duration ended. The match is complete." });
      }
    });
    [battle] = await db.select({
      id: battles.id, inviteCode: battles.inviteCode, title: battles.title, game: battles.game,
      format: battles.format, durationMinutes: battles.durationMinutes, status: battles.status,
      hostId: battles.hostId, startsAt: battles.startsAt, endsAt: battles.endsAt,
    }).from(battles).where(eq(battles.id, battle.id)).limit(1);
    if (!battle) return NextResponse.json({ error: "Battle room not found." }, { status: 404 });
  }

  const participants = await db.select({
    userId: battleParticipants.userId,
    side: battleParticipants.side,
    joinedAt: battleParticipants.joinedAt,
    displayName: profiles.displayName,
    username: profiles.username,
  }).from(battleParticipants)
    .leftJoin(profiles, eq(battleParticipants.userId, profiles.userId))
    .where(eq(battleParticipants.battleId, battle.id))
    .orderBy(asc(battleParticipants.joinedAt));

  if (!participants.some((participant) => participant.userId === session.user.id)) {
    return NextResponse.json({ error: "Only joined participants can view this room." }, { status: 403 });
  }

  const events = await db.select({
    id: battleEvents.id, eventType: battleEvents.eventType, body: battleEvents.body,
    createdAt: battleEvents.createdAt,
    displayName: profiles.displayName,
  }).from(battleEvents)
    .leftJoin(profiles, eq(battleEvents.userId, profiles.userId))
    .where(eq(battleEvents.battleId, battle.id))
    .orderBy(desc(battleEvents.createdAt)).limit(60);

  const { hostId, ...publicBattle } = battle;
  const safeParticipants = participants.map(({ userId, ...participant }) => ({ ...participant, isHost: userId === hostId }));
  return NextResponse.json({ battle: publicBattle, isHost: session?.user?.id === hostId, isParticipant: !!session?.user?.id && participants.some((participant) => participant.userId === session.user.id), participants: safeParticipants, events: events.reverse() });
}

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to use the battle room." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid room action." }, { status: 400 });
  const { inviteCode } = await params;

  const result = await db.transaction(async (tx) => {
    const [battle] = await tx.select().from(battles)
      .where(eq(battles.inviteCode, inviteCode.toUpperCase())).for("update").limit(1);
    if (!battle) return { error: "Battle room not found.", status: 404 as const };

    const [participant] = await tx.select().from(battleParticipants)
      .where(and(eq(battleParticipants.battleId, battle.id), eq(battleParticipants.userId, session.user.id))).limit(1);
    if (!participant) return { error: "Only joined participants can use this room.", status: 403 as const };

    const action = parsed.data;
    if (action.action === "START") {
      if (battle.hostId !== session.user.id) return { error: "Only the host can start this battle.", status: 403 as const };
      if (battle.status !== "OPEN") return { error: "This battle is not open.", status: 409 as const };
      const [total] = await tx.select({ value: count() }).from(battleParticipants)
        .where(eq(battleParticipants.battleId, battle.id));
      if (total.value < 2) return { error: "At least two participants are required to start.", status: 409 as const };
      await tx.update(battles).set({ status: "LIVE", startsAt: new Date() }).where(eq(battles.id, battle.id));
      await tx.insert(battleEvents).values({ battleId: battle.id, userId: session.user.id, eventType: "SYSTEM", body: "The host started the battle." });
      return { ok: true };
    }
    if (action.action === "END") {
      if (battle.hostId !== session.user.id) return { error: "Only the host can end this battle.", status: 403 as const };
      if (battle.status !== "LIVE") return { error: "This battle is not live.", status: 409 as const };
      await tx.update(battles).set({ status: "COMPLETED", endsAt: new Date() }).where(eq(battles.id, battle.id));
      await tx.insert(battleEvents).values({ battleId: battle.id, userId: session.user.id, eventType: "SYSTEM", body: "The host ended the battle." });
      return { ok: true };
    }
    if (battle.status !== "LIVE") return { error: "Chat and reactions are available while the battle is live.", status: 409 as const };

    const [recent] = await tx.select({ value: count() }).from(battleEvents)
      .where(and(
        eq(battleEvents.battleId, battle.id),
        eq(battleEvents.userId, session.user.id),
        gte(battleEvents.createdAt, new Date(Date.now() - 60_000)),
      ));
    if (recent.value >= 12) return { error: "Slow down for a moment before sending another update.", status: 429 as const };

    await tx.insert(battleEvents).values({
      battleId: battle.id,
      userId: session.user.id,
      eventType: action.action,
      body: action.body,
    });
    return { ok: true };
  });

  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
