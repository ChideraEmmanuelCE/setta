import { NextResponse } from "next/server";
import { and, count, eq, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { battleParticipants, battles, notifications } from "@/lib/db/schema";
import { demoModeEnabled, getDemoBattle, getDemoProfile, joinDemoBattle } from "@/lib/demo-store";

type Context = { params: Promise<{ inviteCode: string }> };

export async function GET(_request: Request, { params }: Context) {
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const session = await auth();
  const { inviteCode } = await params;
  if (!db && demoModeEnabled) { const battle=getDemoBattle(inviteCode); if(!battle)return NextResponse.json({error:"Invitation not found."},{status:404}); return NextResponse.json({battle:{id:battle.id,inviteCode:battle.inviteCode,title:battle.title,game:battle.game,category:battle.category,format:battle.format,durationMinutes:battle.durationMinutes,status:battle.status,createdAt:battle.createdAt,participantCount:battle.participants.length,capacity:battle.format==="2 vs 2"?4:battle.format==="Open challenge"?20:2,isHost:session?.user?.id===battle.hostId}}); }
  const [battle] = await db.select({
    id: battles.id,
    hostId: battles.hostId,
    inviteCode: battles.inviteCode,
    title: battles.title,
    game: battles.game,
    category: battles.category,
    format: battles.format,
    durationMinutes: battles.durationMinutes,
    status: battles.status,
    createdAt: battles.createdAt,
    participantCount: sql<number>`count(${battleParticipants.userId})::int`,
    capacity: sql<number>`case when ${battles.format} = '2 vs 2' then 4 when ${battles.format} = 'Open challenge' then 20 else 2 end`,
  }).from(battles)
    .leftJoin(battleParticipants, eq(battles.id, battleParticipants.battleId))
    .where(eq(battles.inviteCode, inviteCode.toUpperCase()))
    .groupBy(battles.id)
    .limit(1);
  if (!battle) return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
  const { hostId, ...publicBattle } = battle;
  return NextResponse.json({ battle: { ...publicBattle, isHost: session?.user?.id === hostId } });
}

export async function POST(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to join this battle." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { inviteCode } = await params;
  if (!db && demoModeEnabled) { const result=joinDemoBattle(inviteCode,session.user.id); return "error" in result ? NextResponse.json({error:result.error},{status:result.status}) : NextResponse.json({...result,mode:"DEMO"}); }
  const result = await db.transaction(async (tx) => {
    const [battle] = await tx.select().from(battles)
      .where(and(eq(battles.inviteCode, inviteCode.toUpperCase()), eq(battles.status, "OPEN")))
      .for("update").limit(1);
    if (!battle) return { error: "This battle is unavailable.", status: 404 as const };
    if (battle.hostId === session.user.id) return { error: "You created this battle.", status: 409 as const };
    const [participantTotal] = await tx.select({ total: count() }).from(battleParticipants)
      .where(eq(battleParticipants.battleId, battle.id));
    const capacity = battle.format === "2 vs 2" ? 4 : battle.format === "Open challenge" ? 20 : 2;
    const [existing] = await tx.select().from(battleParticipants)
      .where(and(eq(battleParticipants.battleId, battle.id), eq(battleParticipants.userId, session.user.id))).limit(1);
    if (existing) return { battleId: battle.id, joined: true };
    if (participantTotal.total >= capacity) return { error: "This battle is full.", status: 409 as const };
    let side: "A" | "B" = "B";
    if (battle.format !== "1 vs 1") {
      const [sideA] = await tx.select({ total: count() }).from(battleParticipants)
        .where(and(eq(battleParticipants.battleId, battle.id), eq(battleParticipants.side, "A")));
      const [sideB] = await tx.select({ total: count() }).from(battleParticipants)
        .where(and(eq(battleParticipants.battleId, battle.id), eq(battleParticipants.side, "B")));
      side = sideA.total < sideB.total ? "A" : "B";
    }
    await tx.insert(battleParticipants).values({ battleId: battle.id, userId: session.user.id, side }).onConflictDoNothing();
    await tx.insert(notifications).values({ userId: battle.hostId, type: "BATTLE_JOINED", title: "A player joined your battle", body: `Someone joined “${battle.title}”.` });
    return { battleId: battle.id, joined: true };
  });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
