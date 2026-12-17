import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, sql, sum } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { battleParticipants, battles, follows, gamePlays, profiles } from "@/lib/db/schema";
import { demoModeEnabled, getDemoProfile, listDemoPlays } from "@/lib/demo-store";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to open Creator Studio." }, { status: 401 });
  }
  if (!db && demoModeEnabled) { const plays=listDemoPlays(session.user.id); const profile=getDemoProfile(session.user.id); const gameMap=new Map<string,{plays:number;xp:number}>(); for(const play of plays){const item=gameMap.get(play.game)??{plays:0,xp:0};item.plays++;item.xp+=play.points;gameMap.set(play.game,item);} const battlesJoined=[]; return NextResponse.json({profile:profile?{username:profile.username,displayName:profile.displayName,bio:profile.bio,category:profile.category,location:profile.location,isPublic:profile.isPublic,updatedAt:profile.updatedAt}:null,audience:{followers:0,newFollowers7d:0,newFollowers30d:0,trend:Array.from({length:7},(_,index)=>({day:new Date(Date.now()-(6-index)*86400000).toISOString().slice(0,10),label:new Date(Date.now()-(6-index)*86400000).toLocaleDateString("en",{weekday:"short"}),followers:0}))},performance:{battlesJoined:battlesJoined.length,completedBattles:0,gamesPlayed:plays.length,xpEarned:plays.reduce((n,p)=>n+p.points,0)},topGames:[...gameMap.entries()].map(([game,v])=>({game,...v})).sort((a,b)=>b.plays-a.plays).slice(0,5),recentPlays:plays.slice(0,8).map(({id,game,outcome,points,createdAt})=>({id,game,outcome,points,createdAt})),recentBattles:[],mode:"DEMO"}); }
  if (!db) {
    return NextResponse.json({ error: "Creator Studio is temporarily unavailable." }, { status: 503 });
  }

  const userId = session.user.id;
  const now = new Date();
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setUTCHours(0, 0, 0, 0);
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const followerDay = sql<string>`to_char(date_trunc('day', ${follows.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`;
  const [profile, followerTotal, newFollowers7d, newFollowers30d, followerTrendRows, battleTotal, completedTotal, gameTotals, topGames, recentPlays, recentBattles] = await Promise.all([
    db.select({
      username: profiles.username,
      displayName: profiles.displayName,
      bio: profiles.bio,
      category: profiles.category,
      location: profiles.location,
      isPublic: profiles.isPublic,
      updatedAt: profiles.updatedAt,
    }).from(profiles).where(eq(profiles.userId, userId)).limit(1),
    db.select({ value: count() }).from(follows).where(eq(follows.creatorId, userId)),
    db.select({ value: count() }).from(follows).where(and(eq(follows.creatorId, userId), gte(follows.createdAt, sevenDaysAgo))),
    db.select({ value: count() }).from(follows).where(and(eq(follows.creatorId, userId), gte(follows.createdAt, thirtyDaysAgo))),
    db.select({ day: followerDay, followers: count() }).from(follows)
      .where(and(eq(follows.creatorId, userId), gte(follows.createdAt, sevenDaysAgo)))
      .groupBy(followerDay).orderBy(followerDay),
    db.select({ value: count() }).from(battleParticipants).where(eq(battleParticipants.userId, userId)),
    db.select({ value: count() }).from(battleParticipants)
      .innerJoin(battles, eq(battles.id, battleParticipants.battleId))
      .where(and(eq(battleParticipants.userId, userId), eq(battles.status, "COMPLETED"))),
    db.select({
      plays: count(),
      xp: sql<string>`coalesce(sum(${gamePlays.points}), 0)::text`,
    }).from(gamePlays).where(eq(gamePlays.userId, userId)),
    db.select({
      game: gamePlays.game,
      plays: count(),
      xp: sql<string>`coalesce(sum(${gamePlays.points}), 0)::text`,
    }).from(gamePlays).where(eq(gamePlays.userId, userId))
      .groupBy(gamePlays.game).orderBy(desc(count())).limit(5),
    db.select({
      id: gamePlays.id,
      game: gamePlays.game,
      outcome: gamePlays.outcome,
      points: gamePlays.points,
      createdAt: gamePlays.createdAt,
    }).from(gamePlays).where(eq(gamePlays.userId, userId))
      .orderBy(desc(gamePlays.createdAt)).limit(8),
    db.select({
      inviteCode: battles.inviteCode,
      title: battles.title,
      game: battles.game,
      endedAt: battles.endsAt,
    }).from(battleParticipants)
      .innerJoin(battles, eq(battles.id, battleParticipants.battleId))
      .where(and(eq(battleParticipants.userId, userId), eq(battles.status, "COMPLETED")))
      .orderBy(desc(battles.endsAt)).limit(5),
  ]);

  return NextResponse.json({
    profile: profile[0] ?? null,
    audience: {
      followers: followerTotal[0]?.value ?? 0,
      newFollowers7d: newFollowers7d[0]?.value ?? 0,
      newFollowers30d: newFollowers30d[0]?.value ?? 0,
      trend: Array.from({ length: 7 }, (_, index) => {
        const day = new Date(sevenDaysAgo);
        day.setUTCDate(day.getUTCDate() + index);
        const key = day.toISOString().slice(0, 10);
        return { day: key, label: day.toLocaleDateString("en", { weekday: "short", timeZone: "UTC" }), followers: followerTrendRows.find((row) => row.day === key)?.followers ?? 0 };
      }),
    },
    performance: {
      battlesJoined: battleTotal[0]?.value ?? 0,
      completedBattles: completedTotal[0]?.value ?? 0,
      gamesPlayed: gameTotals[0]?.plays ?? 0,
      xpEarned: Number(gameTotals[0]?.xp ?? 0),
    },
    topGames: topGames.map((row) => ({ game: row.game, plays: row.plays, xp: Number(row.xp) })),
    recentPlays,
    recentBattles,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
