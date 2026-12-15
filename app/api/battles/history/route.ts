import { NextResponse } from "next/server";
import { and, desc, eq, inArray, sum } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { battleParticipants, battleRounds, battles, profiles } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to view your battle history." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  const matches = await db.select({
    id: battles.id, inviteCode: battles.inviteCode, title: battles.title,
    game: battles.game, format: battles.format, status: battles.status,
    durationMinutes: battles.durationMinutes, startsAt: battles.startsAt,
    endsAt: battles.endsAt, joinedAt: battleParticipants.joinedAt,
  }).from(battles).innerJoin(battleParticipants, eq(battleParticipants.battleId, battles.id))
    .where(eq(battleParticipants.userId, session.user.id))
    .orderBy(desc(battles.createdAt)).limit(30);

  if (matches.length === 0) return NextResponse.json({ matches: [] });
  const ids = matches.map((match) => match.id);
  const participants = await db.select({
    battleId: battleParticipants.battleId, userId: battleParticipants.userId,
    displayName: profiles.displayName, username: profiles.username,
  }).from(battleParticipants).leftJoin(profiles, eq(battleParticipants.userId, profiles.userId))
    .where(inArray(battleParticipants.battleId, ids));
  const totals = await db.select({
    battleId: battleRounds.battleId, userId: battleRounds.userId,
    points: sum(battleRounds.points),
  }).from(battleRounds).where(inArray(battleRounds.battleId, ids))
    .groupBy(battleRounds.battleId, battleRounds.userId);

  const history = matches.map((match) => {
    const players = participants.filter((player) => player.battleId === match.id).map((player) => ({
      displayName: player.displayName || "Setta player",
      username: player.username,
      points: Number(totals.find((total) => total.battleId === match.id && total.userId === player.userId)?.points ?? 0),
      isYou: player.userId === session.user.id,
    }));
    const mine = players.find((player) => player.isYou);
    const highest = Math.max(0, ...players.map((player) => player.points));
    return {
      ...match,
      myPoints: mine?.points ?? 0,
      players: players.map(({ isYou, ...player }) => ({ ...player, isYou })),
      result: match.status !== "COMPLETED" ? "IN_PROGRESS" : (mine?.points ?? 0) === highest && highest > 0 ? "TOP_SCORE" : "COMPLETED",
    };
  });
  return NextResponse.json({ matches: history });
}
