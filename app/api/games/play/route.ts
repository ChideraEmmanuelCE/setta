import { NextResponse } from "next/server";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { gamePlays, gameRoundCommitments } from "@/lib/db/schema";
import { decryptServerSeed, resolveCommittedRound, type LaunchGame } from "@/lib/games/fairness";

const playSchema = z.discriminatedUnion("game", [
  z.object({ game: z.literal("Even or Odd"), selection: z.enum(["EVEN", "ODD"]), commitmentId: z.string().uuid(), requestId: z.string().uuid() }),
  z.object({ game: z.literal("Lucky Spin"), commitmentId: z.string().uuid(), requestId: z.string().uuid() }),
  z.object({ game: z.literal("Spin the Bottle"), commitmentId: z.string().uuid(), requestId: z.string().uuid() }),
]);

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to view your game history." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const plays = await db.select({
    id: gamePlays.id, game: gamePlays.game, selection: gamePlays.selection,
    outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
    commitmentId: gamePlays.commitmentId,
  }).from(gamePlays).where(eq(gamePlays.userId, session.user.id))
    .orderBy(desc(gamePlays.createdAt)).limit(20);
  return NextResponse.json({ plays });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to play and save your results." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  const parsed = playSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Prepare a round first, then submit a valid game choice." }, { status: 400 });
  const input = parsed.data;

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx.select({
      id: gamePlays.id, userId: gamePlays.userId, game: gamePlays.game, selection: gamePlays.selection,
      outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
      commitmentId: gamePlays.commitmentId,
    }).from(gamePlays).where(eq(gamePlays.requestId, input.requestId)).limit(1);

    if (existing) {
      // A request ID is an idempotency key, not permission to replay a
      // different payload. Only an exact retry may receive the prior result.
      const requestedSelection = input.game === "Even or Odd" ? input.selection : null;
      if (
        existing.userId !== session.user.id ||
        existing.game !== input.game ||
        existing.commitmentId !== input.commitmentId ||
        existing.selection !== requestedSelection
      ) {
        return { error: "This request ID was already used for a different game round. Prepare a new round.", status: 409 as const };
      }

      const [commitment] = existing.commitmentId ? await tx.select({
        serverSeedHash: gameRoundCommitments.serverSeedHash,
        serverSeed: gameRoundCommitments.serverSeed,
        clientSeed: gameRoundCommitments.clientSeed,
        nonce: gameRoundCommitments.nonce,
      }).from(gameRoundCommitments).where(eq(gameRoundCommitments.id, existing.commitmentId)).limit(1) : [];
      const revealedServerSeed = commitment ? decryptServerSeed(commitment.serverSeed) : null;
      return {
        play: existing,
        fairness: commitment && revealedServerSeed ? {
          ...commitment,
          serverSeed: revealedServerSeed,
          digest: resolveCommittedRound({
            game: existing.game as LaunchGame,
            selection: existing.selection === "EVEN" || existing.selection === "ODD" ? existing.selection : undefined,
            serverSeed: revealedServerSeed,
            clientSeed: commitment.clientSeed,
            nonce: commitment.nonce,
          }).digest,
        } : null,
        replayed: true,
      };
    }

    const [recent] = await tx.select({ total: count() }).from(gamePlays)
      .where(and(eq(gamePlays.userId, session.user.id), gte(gamePlays.createdAt, new Date(Date.now() - 60_000))));
    if (recent.total >= 10) return { error: "You've played several rounds. Wait a moment and try again.", status: 429 as const };

    const [commitment] = await tx.select().from(gameRoundCommitments)
      .where(and(
        eq(gameRoundCommitments.id, input.commitmentId),
        eq(gameRoundCommitments.userId, session.user.id),
        eq(gameRoundCommitments.game, input.game),
      )).for("update").limit(1);
    if (!commitment) return { error: "This round commitment was not found. Prepare a new round.", status: 404 as const };
    if (commitment.requestId !== input.requestId) return { error: "The play request does not match this round commitment.", status: 409 as const };
    if (commitment.consumedAt) return { error: "This round commitment has already been used. Prepare a new round.", status: 409 as const };
    if (commitment.expiresAt <= new Date()) return { error: "This round commitment expired. Prepare a new round.", status: 410 as const };

    const revealedServerSeed = decryptServerSeed(commitment.serverSeed);
    const resolved = resolveCommittedRound({
      game: input.game,
      selection: input.game === "Even or Odd" ? input.selection : undefined,
      serverSeed: revealedServerSeed,
      clientSeed: commitment.clientSeed,
      nonce: commitment.nonce,
    });

    const [created] = await tx.insert(gamePlays).values({
      requestId: input.requestId,
      commitmentId: commitment.id,
      userId: session.user.id,
      game: input.game,
      selection: resolved.selection,
      outcome: resolved.outcome,
      points: resolved.points,
    }).onConflictDoNothing().returning({
      id: gamePlays.id, game: gamePlays.game, selection: gamePlays.selection,
      outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
    });

    if (!created) return { error: "This play request has already been processed. Refresh your game history.", status: 409 as const };

    await tx.update(gameRoundCommitments).set({ consumedAt: new Date() })
      .where(eq(gameRoundCommitments.id, commitment.id));

    return {
      play: created,
      fairness: {
        serverSeedHash: commitment.serverSeedHash,
        serverSeed: revealedServerSeed,
        clientSeed: commitment.clientSeed,
        nonce: commitment.nonce,
        digest: resolved.digest,
      },
      replayed: false,
    };
  });

  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
