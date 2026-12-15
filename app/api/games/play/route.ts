import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { gamePlays } from "@/lib/db/schema";

const playSchema = z.discriminatedUnion("game", [
  z.object({ game: z.literal("Even or Odd"), selection: z.enum(["EVEN", "ODD"]), requestId: z.string().uuid() }),
  z.object({ game: z.literal("Lucky Spin"), requestId: z.string().uuid() }),
  z.object({ game: z.literal("Spin the Bottle"), requestId: z.string().uuid() }),
]);

const socialPrompts = [
  "Give someone in the room a genuine compliment.",
  "Name a song that matches your mood right now.",
  "Tell the group about a small win from this week.",
  "Describe your dream weekend in ten seconds.",
  "Share one skill you wish you could master instantly.",
  "Give your best sports commentator introduction.",
  "Name a film you think everyone should watch.",
  "Tell a short story about an unexpected good moment.",
];

const wheel = [
  { label: "No points this time", points: 0 },
  { label: "5 experience points", points: 5 },
  { label: "10 experience points", points: 10 },
  { label: "15 experience points", points: 15 },
  { label: "25 experience points", points: 25 },
];

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to view your game history." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const plays = await db.select({
    id: gamePlays.id, game: gamePlays.game, selection: gamePlays.selection,
    outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
  }).from(gamePlays).where(eq(gamePlays.userId, session.user.id))
    .orderBy(desc(gamePlays.createdAt)).limit(20);
  return NextResponse.json({ plays });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to play and save your results." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  const parsed = playSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid game and submit a valid play request." }, { status: 400 });
  const input = parsed.data;

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx.select({
      id: gamePlays.id, game: gamePlays.game, selection: gamePlays.selection,
      outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
    }).from(gamePlays).where(and(eq(gamePlays.requestId, input.requestId), eq(gamePlays.userId, session.user.id))).limit(1);
    if (existing) return { play: existing, replayed: true };

    const [recent] = await tx.select({ total: count() }).from(gamePlays)
      .where(and(eq(gamePlays.userId, session.user.id), gte(gamePlays.createdAt, new Date(Date.now() - 60_000))));
    if (recent.total >= 10) return { error: "You've played several rounds. Wait a moment and try again.", status: 429 as const };

    let outcome = "";
    let points = 0;
    let selection: string | null = null;

    if (input.game === "Even or Odd") {
      selection = input.selection;
      const number = randomInt(1, 101);
      const actual = number % 2 === 0 ? "EVEN" : "ODD";
      const correct = actual === input.selection;
      points = correct ? 10 : 0;
      outcome = `The number was ${number} (${actual}). ${correct ? "Correct call — 10 experience points." : "Not this round — try again."}`;
    } else if (input.game === "Lucky Spin") {
      const prize = wheel[randomInt(0, wheel.length)];
      points = prize.points;
      outcome = `The wheel landed on: ${prize.label}.`;
    } else {
      outcome = socialPrompts[randomInt(0, socialPrompts.length)];
    }

    const [created] = await tx.insert(gamePlays).values({
      requestId: input.requestId, userId: session.user.id, game: input.game,
      selection, outcome, points,
    }).onConflictDoNothing().returning({
      id: gamePlays.id, game: gamePlays.game, selection: gamePlays.selection,
      outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
    });

    if (created) return { play: created, replayed: false };
    const [replay] = await tx.select({
      id: gamePlays.id, game: gamePlays.game, selection: gamePlays.selection,
      outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
    }).from(gamePlays).where(and(eq(gamePlays.requestId, input.requestId), eq(gamePlays.userId, session.user.id))).limit(1);
    return { play: replay, replayed: true };
  });

  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
