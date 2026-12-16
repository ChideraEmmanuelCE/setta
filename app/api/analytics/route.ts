import { NextResponse } from "next/server";
import { desc, eq, gte } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { battleParticipants, battles, gamePlays } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to view your analytics." }, { status: 401 });
  }
  if (!db) {
    return NextResponse.json({ error: "Analytics are temporarily unavailable." }, { status: 503 });
  }

  const now = new Date();
  const since = new Date(now);
  since.setUTCDate(since.getUTCDate() - 29);
  since.setUTCHours(0, 0, 0, 0);

  const [plays, joinedBattles] = await Promise.all([
    db.select({
      id: gamePlays.id,
      game: gamePlays.game,
      points: gamePlays.points,
      outcome: gamePlays.outcome,
      createdAt: gamePlays.createdAt,
    }).from(gamePlays)
      .where(eq(gamePlays.userId, session.user.id))
      .orderBy(desc(gamePlays.createdAt))
      .limit(500),
    db.select({
      id: battles.id,
      inviteCode: battles.inviteCode,
      title: battles.title,
      game: battles.game,
      status: battles.status,
      joinedAt: battleParticipants.joinedAt,
    }).from(battleParticipants)
      .innerJoin(battles, eq(battles.id, battleParticipants.battleId))
      .where(eq(battleParticipants.userId, session.user.id))
      .orderBy(desc(battleParticipants.joinedAt))
      .limit(100),
  ]);

  const recentPlays = plays.filter((play) => new Date(play.createdAt) >= since);
  const recentBattles = joinedBattles.filter((battle) => new Date(battle.joinedAt) >= since);
  const daily = Array.from({ length: 14 }, (_, index) => {
    const day = new Date(now);
    day.setUTCHours(0, 0, 0, 0);
    day.setUTCDate(day.getUTCDate() - (13 - index));
    const key = day.toISOString().slice(0, 10);
    const gameCount = recentPlays.filter((play) => new Date(play.createdAt).toISOString().slice(0, 10) === key).length;
    const battleCount = recentBattles.filter((battle) => new Date(battle.joinedAt).toISOString().slice(0, 10) === key).length;
    return {
      date: key,
      label: day.toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" }),
      games: gameCount,
      battles: battleCount,
      total: gameCount + battleCount,
    };
  });

  const gameMap = new Map<string, { plays: number; xp: number }>();
  for (const play of recentPlays) {
    const current = gameMap.get(play.game) ?? { plays: 0, xp: 0 };
    current.plays += 1;
    current.xp += play.points;
    gameMap.set(play.game, current);
  }
  const games = [...gameMap.entries()]
    .map(([name, values]) => ({ name, ...values }))
    .sort((a, b) => b.plays - a.plays || b.xp - a.xp);
  const activity = [
    ...recentPlays.map((play) => ({
      id: `game-${play.id}`,
      kind: "GAME_PLAY" as const,
      title: play.game,
      detail: play.outcome,
      points: play.points,
      createdAt: play.createdAt,
    })),
    ...recentBattles.map((battle) => ({
      id: `battle-${battle.id}`,
      kind: "BATTLE_JOINED" as const,
      title: battle.title,
      detail: `${battle.game} · ${battle.status === "COMPLETED" ? "Completed" : battle.status === "LIVE" ? "Live battle" : "Joined battle"}`,
      points: null,
      createdAt: battle.joinedAt,
      inviteCode: battle.inviteCode,
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 20);

  return NextResponse.json({
    periodDays: 30,
    summary: {
      gamesPlayed: recentPlays.length,
      xpEarned: recentPlays.reduce((total, play) => total + play.points, 0),
      battlesJoined: recentBattles.length,
      completedBattles: recentBattles.filter((battle) => battle.status === "COMPLETED").length,
      activeDays: daily.filter((day) => day.total > 0).length,
      favouriteGame: games[0]?.name ?? null,
    },
    daily,
    games,
    activity,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
