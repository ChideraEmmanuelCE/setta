import { NextResponse } from "next/server";
import { and, asc, eq, sum, count } from "drizzle-orm";
import { db } from "@/lib/db";
import { battleParticipants, battleRoundSessions, battleRounds, battles, profiles } from "@/lib/db/schema";
type Context = { params: Promise<{ inviteCode: string }> };
export async function GET(_request: Request, { params }: Context) {
  if (!db) return NextResponse.json({ error: "Match results are temporarily unavailable." }, { status: 503 });
  const { inviteCode } = await params;
  const [battle] = await db.select({ id: battles.id, title: battles.title, game: battles.game, format: battles.format, durationMinutes: battles.durationMinutes, status: battles.status, endsAt: battles.endsAt })
    .from(battles).where(eq(battles.inviteCode, inviteCode.toUpperCase())).limit(1);
  if (!battle || battle.status !== "COMPLETED") return NextResponse.json({ error: "This match result is not available yet." }, { status: 404 });
  const participants = await db.select({ userId: battleParticipants.userId, displayName: profiles.displayName, username: profiles.username, isPublic: profiles.isPublic })
    .from(battleParticipants).leftJoin(profiles, eq(battleParticipants.userId, profiles.userId))
    .where(eq(battleParticipants.battleId, battle.id)).orderBy(asc(battleParticipants.joinedAt));
  const totals = await db.select({ userId: battleRounds.userId, points: sum(battleRounds.points) }).from(battleRounds)
    .where(eq(battleRounds.battleId, battle.id)).groupBy(battleRounds.userId);
  const players = participants.map((p) => ({ name: p.isPublic ? p.displayName || (p.username ? `@${p.username}` : "Setta player") : "Setta player", username: p.isPublic ? p.username : null, points: Number(totals.find((t) => t.userId === p.userId)?.points ?? 0) }));
  const highestScore = Math.max(0, ...players.map((p) => p.points));
  const leaders = highestScore > 0 ? players.filter((p) => p.points === highestScore) : [];
  const [roundCount] = await db.select({ value: count() }).from(battleRoundSessions).where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "RESOLVED")));
  return NextResponse.json({ match: { title: battle.title, game: battle.game, format: battle.format, durationMinutes: battle.durationMinutes, endedAt: battle.endsAt, players, winningScore: highestScore, winnerNames: leaders.map((p) => p.name), hasWinner: leaders.length > 0, isTie: leaders.length > 1, roundsPlayed: roundCount.value } },
    { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } });
}
