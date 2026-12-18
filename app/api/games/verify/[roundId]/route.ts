import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { gamePlays, gameRoundCommitments } from "@/lib/db/schema";
import { demoModeEnabled, getDemoPlayById } from "@/lib/demo-store";
import { decryptServerSeed, hashServerSeed, launchGames, resolveCommittedRound, type LaunchGame } from "@/lib/games/fairness";

type Context = { params: Promise<{ roundId: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { roundId } = await params;
  if (!z.string().uuid().safeParse(roundId).success) return NextResponse.json({ error: "Invalid round identifier." }, { status: 400 });
  if (!db && demoModeEnabled) { const row=getDemoPlayById(roundId); if(!row)return NextResponse.json({error:"This round has no stored fairness proof."},{status:404}); const seedHashValid=hashServerSeed(row.fairness.serverSeed)===row.fairness.serverSeedHash; let resolved: ReturnType<typeof resolveCommittedRound>; try { resolved=resolveCommittedRound({game:row.game as LaunchGame,selection:row.selection??undefined,serverSeed:row.fairness.serverSeed,clientSeed:row.fairness.clientSeed,nonce:row.fairness.nonce}); } catch { return NextResponse.json({error:"Stored round data is invalid and cannot be verified."},{status:409}); } const outcomeValid=resolved.outcome===row.outcome&&resolved.points===row.points; return NextResponse.json({valid:seedHashValid&&outcomeValid,checks:{seedHashValid,outcomeValid},proof:{roundId:row.id,game:row.game,selection:row.selection,serverSeedHash:row.fairness.serverSeedHash,serverSeed:row.fairness.serverSeed,clientSeed:row.fairness.clientSeed,nonce:row.fairness.nonce,digest:resolved.digest,outcome:row.outcome,points:row.points},mode:"DEMO"},{headers:{"Cache-Control":"no-store"}}); }
  if (!db) return NextResponse.json({error:"Database is not configured."},{status:503});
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
  if (!(launchGames as readonly string[]).includes(row.game)) {
    return NextResponse.json({ error: "This game version cannot be independently verified." }, { status: 409 });
  }

  let revealedServerSeed: string;
  try { revealedServerSeed = decryptServerSeed(row.serverSeed); }
  catch { return NextResponse.json({ error: "This round seed could not be decrypted for verification." }, { status: 503 }); }
  const seedHashValid = hashServerSeed(revealedServerSeed) === row.serverSeedHash;
  let resolved: ReturnType<typeof resolveCommittedRound>;
  try {
    resolved = resolveCommittedRound({
      game: row.game as LaunchGame,
      selection: row.selection ?? undefined,
      serverSeed: revealedServerSeed,
      clientSeed: row.clientSeed,
      nonce: row.nonce,
    });
  } catch {
    return NextResponse.json({ error: "Stored round data is invalid and cannot be verified." }, { status: 409 });
  }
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
