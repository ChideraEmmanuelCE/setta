import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { gamePlays, gameRoundCommitments } from "@/lib/db/schema";
import { decryptServerSeed, hashServerSeed, resolveCommittedRound, type LaunchGame } from "@/lib/games/fairness";

type Context = { params: Promise<{ roundId: string }> };

export async function GET(_request: Request, { params }: Context) {
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { roundId } = await params;
  if (!z.string().uuid().safeParse(roundId).success) return NextResponse.json({ error: "Invalid round identifier." }, { status: 400 });
  const [row] = await db.select({
    id: gamePlays.id,
    game: gamePlays.game,
    selection: gamePlays.selection,
    outcome: gamePlays.outcome,
    points: gamePlays.points,
    serverSeedHash: gameRoundCommitments.serverSeedHash,
    serverSeed: gameRoundCommitments.serverSeed,
    clientSeed: gameRoundCommitments.clientSeed,
    nonce: gameRoundCommitments.nonce,
  }).from(gamePlays)
    .innerJoin(gameRoundCommitments, eq(gameRoundCommitments.id, gamePlays.commitmentId))
    .where(eq(gamePlays.id, roundId))
    .limit(1);

  if (!row) return NextResponse.json({ error: "This round has no stored fairness proof." }, { status: 404 });
  if (!["Even or Odd", "Spin the Bottle", "Lucky Spin"].includes(row.game)) {
    return NextResponse.json({ error: "This game version cannot be independently verified." }, { status: 409 });
  }

  let revealedServerSeed: string;
  try { revealedServerSeed = decryptServerSeed(row.serverSeed); }
  catch { return NextResponse.json({ error: "This round seed could not be decrypted for verification." }, { status: 503 }); }
  const seedHashValid = hashServerSeed(revealedServerSeed) === row.serverSeedHash;
  const resolved = resolveCommittedRound({
    game: row.game as LaunchGame,
    selection: row.selection === "EVEN" || row.selection === "ODD" ? row.selection : undefined,
    serverSeed: revealedServerSeed,
    clientSeed: row.clientSeed,
    nonce: row.nonce,
  });
  const outcomeValid = resolved.outcome === row.outcome && resolved.points === row.points;
  return NextResponse.json({
    valid: seedHashValid && outcomeValid,
    checks: { seedHashValid, outcomeValid },
    proof: {
      roundId: row.id,
      game: row.game,
      selection: row.selection,
      serverSeedHash: row.serverSeedHash,
      serverSeed: revealedServerSeed,
      clientSeed: row.clientSeed,
      nonce: row.nonce,
      digest: resolved.digest,
      outcome: row.outcome,
      points: row.points,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
