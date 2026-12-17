import { NextResponse } from "next/server";
import { count, desc, eq, inArray, max, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { battleParticipants, battleRounds, battles, follows, gamePlays, profiles, users } from "@/lib/db/schema";
import { calculateProgression } from "@/lib/progression";
import { demoFollowerCount, demoModeEnabled, getDemoProfileByUsername, getDemoUser, listDemoPlays } from "@/lib/demo-store";

type Context = { params: Promise<{ username: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { username } = await params;
  if (!db && demoModeEnabled) { const profile=getDemoProfileByUsername(username); if(!profile?.isPublic)return NextResponse.json({error:"Creator not found."},{status:404}); const plays=listDemoPlays(profile.userId); const progression=calculateProgression({roundsPlayed:plays.length,totalXp:plays.reduce((n,p)=>n+p.points,0),bestRound:plays.reduce((n,p)=>Math.max(n,p.points),0)}); return NextResponse.json({creator:{username:profile.username,image:getDemoUser(profile.userId)?.image??null,displayName:profile.displayName,bio:profile.bio,category:profile.category,location:profile.location,joinedAt:profile.createdAt,followerCount:demoFollowerCount(profile.userId),battlesPlayed:0,wins:0,ties:0,winRate:null,recentMatches:[],progression},mode:"DEMO"}); }
  if (!db) return NextResponse.json({ error: "Creator profiles are temporarily unavailable." }, { status: 503 });
  const [profile] = await db.select({
    userId: profiles.userId,
    image: users.image,
    username: profiles.username,
    displayName: profiles.displayName,
    bio: profiles.bio,
    category: profiles.category,
    location: profiles.location,
    createdAt: profiles.createdAt,
  }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(eq(profiles.username, username.toLowerCase())).limit(1);

  if (!profile) return NextResponse.json({ error: "Creator not found." }, { status: 404 });
  const [visibility] = await db.select({ isPublic: profiles.isPublic }).from(profiles).where(eq(profiles.userId, profile.userId)).limit(1);
  if (!visibility?.isPublic) return NextResponse.json({ error: "This creator profile is private." }, { status: 404 });

  const [followerRow] = await db.select({ value: count() }).from(follows).where(eq(follows.creatorId, profile.userId));
  const [gameTotals] = await db.select({
    roundsPlayed: count(),
    totalXp: sum(gamePlays.points),
    bestRound: max(gamePlays.points),
  }).from(gamePlays).where(eq(gamePlays.userId, profile.userId));
  const progression = calculateProgression(gameTotals);
  const completed = await db.select({
    id: battles.id,
    inviteCode: battles.inviteCode,
    title: battles.title,
    game: battles.game,
    endedAt: battles.endsAt,
    status: battles.status,
  }).from(battleParticipants)
    .innerJoin(battles, eq(battles.id, battleParticipants.battleId))
    .where(eq(battleParticipants.userId, profile.userId))
    .orderBy(desc(battles.endsAt))
    .limit(100);

  const completedBattles = completed.filter((battle) => battle.status === "COMPLETED" && battle.endedAt !== null);
  const battleIds = completedBattles.map((battle) => battle.id);
  const scoreRows = battleIds.length ? await db.select({
    battleId: battleRounds.battleId,
    userId: battleRounds.userId,
    points: sum(battleRounds.points),
  }).from(battleRounds).where(inArray(battleRounds.battleId, battleIds))
    .groupBy(battleRounds.battleId, battleRounds.userId) : [];

  let wins = 0;
  let ties = 0;
  const recentMatches = completedBattles.slice(0, 5).map((battle) => {
    const scores = scoreRows.filter((row) => row.battleId === battle.id)
      .map((row) => ({ userId: row.userId, points: Number(row.points ?? 0) }));
    const highest = Math.max(0, ...scores.map((row) => row.points));
    const leaders = highest > 0 ? scores.filter((row) => row.points === highest) : [];
    const isWinner = leaders.some((row) => row.userId === profile.userId);
    const isTie = leaders.length > 1 && isWinner;
    if (isWinner && !isTie) wins += 1;
    if (isTie) ties += 1;
    return {
      inviteCode: battle.inviteCode,
      title: battle.title,
      game: battle.game,
      endedAt: battle.endedAt,
      outcome: !leaders.length ? "NO SCORE" : isTie ? "TIED" : isWinner ? "WON" : "PLAYED",
    };
  });

  // Calculate the full record from the same persisted score rows, not just the recent preview.
  const outcomes = completedBattles.map((battle) => {
    const scores = scoreRows.filter((row) => row.battleId === battle.id)
      .map((row) => ({ userId: row.userId, points: Number(row.points ?? 0) }));
    const highest = Math.max(0, ...scores.map((row) => row.points));
    const leaders = highest > 0 ? scores.filter((row) => row.points === highest) : [];
    if (!leaders.length) return "NO SCORE";
    return leaders.some((row) => row.userId === profile.userId)
      ? leaders.length > 1 ? "TIED" : "WON"
      : "PLAYED";
  });
  wins = outcomes.filter((outcome) => outcome === "WON").length;
  ties = outcomes.filter((outcome) => outcome === "TIED").length;
  const decidedMatches = outcomes.filter((outcome) => outcome === "WON" || outcome === "PLAYED").length;

  return NextResponse.json({
    creator: {
      username: profile.username,
      image: profile.image,
      displayName: profile.displayName,
      bio: profile.bio,
      category: profile.category,
      location: profile.location,
      joinedAt: profile.createdAt,
      followerCount: followerRow.value,
      battlesPlayed: completedBattles.length,
      wins,
      ties,
      winRate: decidedMatches ? Math.round((wins / decidedMatches) * 100) : null,
      recentMatches,
      progression,
    },
  }, { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } });
}
