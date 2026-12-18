import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { gamePlays, gameRoundCommitments } from "@/lib/db/schema";
import { decryptServerSeed, launchGames, resolveCommittedRound, type LaunchGame } from "@/lib/games/fairness";
import { isLaunchGameEnabled } from "@/lib/games/availability";
import { consumeDemoCommitment, createDemoPlay, demoModeEnabled, getDemoCommitment, getDemoPlay, listDemoPlays } from "@/lib/demo-store";

const playSchema = z.object({
  game: z.enum(launchGames),
  selection: z.string().trim().min(1).max(24).optional(),
  commitmentId: z.string().uuid(),
  requestId: z.string().uuid(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to view your game history." }, { status: 401 });
  if (!db && demoModeEnabled) { const plays=listDemoPlays(session.user.id); return NextResponse.json({plays:plays.map(({fairness:_fairness,...play})=>play),totalXp:plays.reduce((n,p)=>n+p.points,0),mode:"DEMO"}); }
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const plays = await db.select({
    id: gamePlays.id, game: gamePlays.game, selection: gamePlays.selection,
    outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
    commitmentId: gamePlays.commitmentId,
  }).from(gamePlays).where(eq(gamePlays.userId, session.user.id))
    .orderBy(desc(gamePlays.createdAt)).limit(20);
  const [totals] = await db.select({ totalXp: sql<number>`coalesce(sum(${gamePlays.points}), 0)` })
    .from(gamePlays).where(eq(gamePlays.userId, session.user.id));
  return NextResponse.json({ plays, totalXp: Number(totals.totalXp) || 0 });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to play and save your results." }, { status: 401 });

  const parsed = playSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Prepare a round first, then submit a valid game choice." }, { status: 400 });
  const input = parsed.data;
  if (!isLaunchGameEnabled(input.game)) return NextResponse.json({ error: "This game is not available in the current Setta release." }, { status: 403 });
  if (!db && demoModeEnabled) {
    const existing=getDemoPlay(input.requestId);
    if(existing){if(existing.userId!==session.user.id||existing.game!==input.game||existing.commitmentId!==input.commitmentId||existing.selection!==(input.selection??null))return NextResponse.json({error:"This request ID was already used for a different game round."},{status:409});return NextResponse.json({play:{id:existing.id,game:existing.game,selection:existing.selection,outcome:existing.outcome,points:existing.points,createdAt:existing.createdAt,commitmentId:existing.commitmentId},fairness:existing.fairness,replayed:true,mode:"DEMO"});}
    const commitment=getDemoCommitment(input.commitmentId,session.user.id);
    if(!commitment)return NextResponse.json({error:"This round commitment was not found. Prepare a new round."},{status:404});
    if(commitment.game!==input.game||commitment.requestId!==input.requestId)return NextResponse.json({error:"The play request does not match this round commitment."},{status:409});
    if(commitment.consumedAt)return NextResponse.json({error:"This round commitment has already been used."},{status:409});
    if(commitment.expiresAt<=new Date())return NextResponse.json({error:"This round commitment expired. Prepare a new round."},{status:410});
    let resolved;try{resolved=resolveCommittedRound({game:input.game,selection:input.selection,serverSeed:commitment.serverSeed,clientSeed:commitment.clientSeed,nonce:commitment.nonce});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Invalid game choice."},{status:400});}
    const play=createDemoPlay({id:randomUUID(),requestId:input.requestId,commitmentId:commitment.id,userId:session.user.id,game:input.game,selection:resolved.selection,outcome:resolved.outcome,points:resolved.points,createdAt:new Date(),fairness:{serverSeedHash:commitment.serverSeedHash,serverSeed:commitment.serverSeed,clientSeed:commitment.clientSeed,nonce:commitment.nonce,digest:resolved.digest}});
    consumeDemoCommitment(commitment.id);
    return NextResponse.json({play:{id:play.id,game:play.game,selection:play.selection,outcome:play.outcome,points:play.points,createdAt:play.createdAt,commitmentId:play.commitmentId},fairness:play.fairness,replayed:false,mode:"DEMO"});
  }
  if (!db) return NextResponse.json({error:"Database is not configured. Enable local demo mode to preview games."},{status:503});

  const result = await db.transaction(async (tx) => {
    const [existing] = await tx.select({
      id: gamePlays.id, userId: gamePlays.userId, game: gamePlays.game, selection: gamePlays.selection,
      outcome: gamePlays.outcome, points: gamePlays.points, createdAt: gamePlays.createdAt,
      commitmentId: gamePlays.commitmentId,
    }).from(gamePlays).where(eq(gamePlays.requestId, input.requestId)).limit(1);

    if (existing) {
      const requestedSelection = input.selection ?? null;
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
      let revealedServerSeed: string | null = null;
      let replayDigest: string | null = null;
      if (commitment) {
        try {
          revealedServerSeed = decryptServerSeed(commitment.serverSeed);
        } catch {
          return { error: "This round's fairness seed cannot be decrypted. Please contact support.", status: 503 as const };
        }
        try {
          replayDigest = resolveCommittedRound({
            game: existing.game as LaunchGame,
            selection: existing.selection ?? undefined,
            serverSeed: revealedServerSeed,
            clientSeed: commitment.clientSeed,
            nonce: commitment.nonce,
          }).digest;
        } catch {
          return { error: "Stored round data is invalid and cannot be replayed safely.", status: 409 as const };
        }
      }
      return {
        play: existing,
        fairness: commitment && revealedServerSeed ? {
          ...commitment,
          serverSeed: revealedServerSeed,
          digest: replayDigest,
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

    let revealedServerSeed: string;
    try {
      revealedServerSeed = decryptServerSeed(commitment.serverSeed);
    } catch {
      return { error: "This round's fairness seed cannot be decrypted. Please contact support.", status: 503 as const };
    }
    let resolved: ReturnType<typeof resolveCommittedRound>;
    try {
      resolved = resolveCommittedRound({
        game: input.game,
        selection: input.selection,
        serverSeed: revealedServerSeed,
        clientSeed: commitment.clientSeed,
        nonce: commitment.nonce,
      });
    } catch (error) {
      return { error: error instanceof Error ? error.message : "This game choice is invalid.", status: 400 as const };
    }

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
