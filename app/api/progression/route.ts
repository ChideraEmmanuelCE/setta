import { NextResponse } from "next/server";
import { count, eq, max, sum } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { gamePlays } from "@/lib/db/schema";
import { calculateProgression } from "@/lib/progression";
import { demoModeEnabled, listDemoPlays } from "@/lib/demo-store";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to view your progression." }, { status: 401 });
  }
  if (!db && demoModeEnabled) { const plays=listDemoPlays(session.user.id); return NextResponse.json({progression:calculateProgression({totalXp:plays.reduce((n,p)=>n+p.points,0),roundsPlayed:plays.length,bestRound:plays.reduce((n,p)=>Math.max(n,p.points),0)}),mode:"DEMO"}); }
  if (!db) {
    return NextResponse.json({ error: "Progression is temporarily unavailable." }, { status: 503 });
  }

  const [totals] = await db.select({
    roundsPlayed: count(),
    totalXp: sum(gamePlays.points),
    bestRound: max(gamePlays.points),
  }).from(gamePlays).where(eq(gamePlays.userId, session.user.id));

  return NextResponse.json({
    progression: calculateProgression(totals),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
