import { NextResponse } from "next/server";
import { and, count, eq, gte, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { gamePlays, tokenLedger, wallets } from "@/lib/db/schema";

const games = [
  "orbit-quest", "gold-rush", "starfall", "royal-clash",
  "turbo-spin", "champions", "fire-temple", "neon-arcade",
] as const;
const playSchema = z.object({
  game: z.enum(games),
  stake: z.literal(250),
  requestId: z.string().uuid(),
});

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to view your game wallet." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "The game wallet is temporarily unavailable." }, { status: 503 });
  try {
    const balance = await db.transaction(async (tx) => {
      await tx.insert(wallets).values({ userId, balance: 0 }).onConflictDoNothing();
      const [legacyGrant] = await tx.select({ id: tokenLedger.id }).from(tokenLedger)
        .where(and(eq(tokenLedger.userId, userId), eq(tokenLedger.reference, `arena-starter:${userId}`))).limit(1);
      if (legacyGrant) {
        const [revocation] = await tx.insert(tokenLedger).values({
          userId, amount: -100000, kind: "DEMO_REVOKE",
          reference: `arena-starter-revoke:${userId}`,
          description: "Removed automatic demo starter credits",
        }).onConflictDoNothing().returning({ id: tokenLedger.id });
        if (revocation) {
          const [remaining] = await tx.select({
            balance: sql<number>`COALESCE(SUM(${tokenLedger.amount}), 0)::int`,
          }).from(tokenLedger).where(and(
            eq(tokenLedger.userId, userId),
            ne(tokenLedger.kind, "DEMO_GRANT"),
            ne(tokenLedger.kind, "DEMO_REVOKE"),
          ));
          await tx.update(wallets).set({
            balance: Math.max(0, Number(remaining?.balance ?? 0)),
            updatedAt: new Date(),
          }).where(eq(wallets.userId, userId));
        }
      }
      const [wallet] = await tx.select({ balance: wallets.balance }).from(wallets).where(eq(wallets.userId, userId)).limit(1);
      return wallet?.balance ?? 0;
    });
    return NextResponse.json({ balance });
  } catch {
    return NextResponse.json({ error: "Could not load your game wallet." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to play Setta games." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "The game wallet is temporarily unavailable." }, { status: 503 });

  const parsed = playSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid game entry request." }, { status: 400 });
  const { game, stake, requestId } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      await tx.insert(wallets).values({ userId, balance: 0 }).onConflictDoNothing();
      const [legacyGrant] = await tx.select({ id: tokenLedger.id }).from(tokenLedger)
        .where(and(eq(tokenLedger.userId, userId), eq(tokenLedger.reference, `arena-starter:${userId}`))).limit(1);
      if (legacyGrant) {
        const [revocation] = await tx.insert(tokenLedger).values({
          userId, amount: -100000, kind: "DEMO_REVOKE",
          reference: `arena-starter-revoke:${userId}`,
          description: "Removed automatic demo starter credits",
        }).onConflictDoNothing().returning({ id: tokenLedger.id });
        if (revocation) {
          const [remaining] = await tx.select({
            balance: sql<number>`COALESCE(SUM(${tokenLedger.amount}), 0)::int`,
          }).from(tokenLedger).where(and(
            eq(tokenLedger.userId, userId),
            ne(tokenLedger.kind, "DEMO_GRANT"),
            ne(tokenLedger.kind, "DEMO_REVOKE"),
          ));
          await tx.update(wallets).set({
            balance: Math.max(0, Number(remaining?.balance ?? 0)),
            updatedAt: new Date(),
          }).where(eq(wallets.userId, userId));
        }
      }
      const [existing] = await tx.select({ id: gamePlays.id }).from(gamePlays)
        .where(and(eq(gamePlays.userId, userId), eq(gamePlays.requestId, requestId))).limit(1);
      if (existing) {
        const [wallet] = await tx.select({ balance: wallets.balance }).from(wallets).where(eq(wallets.userId, userId)).limit(1);
        return { balance: wallet?.balance ?? 0, replayed: true };
      }

      const [wallet] = await tx.select({ balance: wallets.balance }).from(wallets).where(eq(wallets.userId, userId)).limit(1);
      const balance = wallet?.balance ?? 0;
      if (balance < stake) return { error: "Not enough SC. Your game wallet needs at least 250 SC.", status: 400 as const };

      const [recent] = await tx.select({ total: count() }).from(gamePlays)
        .where(and(eq(gamePlays.userId, userId), gte(gamePlays.createdAt, new Date(Date.now() - 60_000))));
      if ((recent?.total ?? 0) >= 20) return { error: "Too many rounds started. Please wait a moment.", status: 429 as const };

      const [updated] = await tx.update(wallets).set({
        balance: sql`${wallets.balance} - ${stake}`,
        updatedAt: new Date(),
      }).where(and(eq(wallets.userId, userId), gte(wallets.balance, stake)))
        .returning({ balance: wallets.balance });
      if (!updated) return { error: "Your balance changed. Refresh your wallet and try again.", status: 409 as const };

      await tx.insert(tokenLedger).values({
        userId, amount: -stake, kind: "GAME_ENTRY",
        reference: `game-entry:${requestId}`,
        description: `Entry fee: ${game}`,
      });
      await tx.insert(gamePlays).values({
        requestId, userId, game, outcome: "Round started. Demo entry fee paid.", points: 0,
      });
      return { balance: updated.balance, replayed: false };
    });

    if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Could not start this round. Your wallet has not been changed." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to save your game result." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "The game service is temporarily unavailable." }, { status: 503 });

  const schema = z.object({
    requestId: z.string().uuid(),
    points: z.number().int().min(0).max(100000),
    outcome: z.string().trim().min(1).max(180),
  });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid game result." }, { status: 400 });

  try {
    const [updated] = await db.update(gamePlays).set({
      points: parsed.data.points,
      outcome: parsed.data.outcome,
    }).where(and(
      eq(gamePlays.userId, userId),
      eq(gamePlays.requestId, parsed.data.requestId),
      eq(gamePlays.outcome, "Round started. Demo entry fee paid."),
    )).returning({ id: gamePlays.id, points: gamePlays.points });
    if (!updated) {
      const [existing] = await db.select({ points: gamePlays.points, outcome: gamePlays.outcome })
        .from(gamePlays).where(and(eq(gamePlays.userId, userId), eq(gamePlays.requestId, parsed.data.requestId))).limit(1);
      if (!existing) return NextResponse.json({ error: "Game round not found." }, { status: 404 });
      return NextResponse.json({ saved: true, alreadyFinished: true, points: existing.points });
    }
    return NextResponse.json({ saved: true, points: updated.points });
  } catch {
    return NextResponse.json({ error: "Could not save this game result." }, { status: 500 });
  }
}
