import { randomBytes, randomUUID, createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { gameRoundCommitments } from "@/lib/db/schema";
import { encryptServerSeed, launchGames } from "@/lib/games/fairness";
import { isLaunchGameEnabled } from "@/lib/games/availability";
import { createDemoCommitment, demoModeEnabled } from "@/lib/demo-store";

const commitSchema = z.object({
  game: z.enum(launchGames),
  requestId: z.string().uuid().optional(),
  clientSeed: z.string().trim().min(1).max(64).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to prepare a game round." }, { status: 401 });
  const parsed = commitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid launch game." }, { status: 400 });
  if (!isLaunchGameEnabled(parsed.data.game)) return NextResponse.json({ error: "This game is not available in the current Setta release." }, { status: 403 });
  if (!db && demoModeEnabled) { const commitment=createDemoCommitment({userId:session.user.id,game:parsed.data.game,requestId:parsed.data.requestId??randomUUID(),clientSeed:parsed.data.clientSeed??randomBytes(16).toString("hex")}); if(!commitment)return NextResponse.json({error:"That round request has already been used. Prepare a new round."},{status:409}); const {serverSeed:_serverSeed,...publicCommitment}=commitment; void _serverSeed; return NextResponse.json({commitment:publicCommitment,mode:"DEMO"},{status:201}); }
  if (!db) return NextResponse.json({error:"Database is not configured. Enable local demo mode to preview games."},{status:503});

  const [recent] = await db.select({ total: count() }).from(gameRoundCommitments)
    .where(and(eq(gameRoundCommitments.userId, session.user.id), gte(gameRoundCommitments.createdAt, new Date(Date.now() - 60_000))));
  if (recent.total >= 20) return NextResponse.json({ error: "Too many round preparations. Wait a moment and try again." }, { status: 429 });

  const requestId = parsed.data.requestId ?? randomUUID();
  const serverSeed = randomBytes(32).toString("hex");
  const serverSeedHash = createHash("sha256").update(serverSeed, "utf8").digest("hex");
  let encryptedServerSeed: string;
  try { encryptedServerSeed = encryptServerSeed(serverSeed); }
  catch { return NextResponse.json({ error: "Game seed encryption is not configured on the server." }, { status: 503 }); }
  const clientSeed = parsed.data.clientSeed ?? randomBytes(16).toString("hex");
  const nonce = Date.now();
  const expiresAt = new Date(Date.now() + 5 * 60_000);

  const [created] = await db.insert(gameRoundCommitments).values({
    requestId,
    userId: session.user.id,
    game: parsed.data.game,
    serverSeedHash,
    serverSeed: encryptedServerSeed,
    clientSeed,
    nonce,
    expiresAt,
  }).onConflictDoNothing().returning({
    id: gameRoundCommitments.id,
    requestId: gameRoundCommitments.requestId,
    game: gameRoundCommitments.game,
    serverSeedHash: gameRoundCommitments.serverSeedHash,
    clientSeed: gameRoundCommitments.clientSeed,
    nonce: gameRoundCommitments.nonce,
  });

  if (created) return NextResponse.json({ commitment: created }, { status: 201 });

  const [existing] = await db.select({
    id: gameRoundCommitments.id,
    requestId: gameRoundCommitments.requestId,
    game: gameRoundCommitments.game,
    serverSeedHash: gameRoundCommitments.serverSeedHash,
    clientSeed: gameRoundCommitments.clientSeed,
    nonce: gameRoundCommitments.nonce,
    consumedAt: gameRoundCommitments.consumedAt,
    expiresAt: gameRoundCommitments.expiresAt,
  }).from(gameRoundCommitments).where(and(
    eq(gameRoundCommitments.requestId, requestId),
    eq(gameRoundCommitments.userId, session.user.id),
  )).limit(1);

  if (
    !existing ||
    existing.game !== parsed.data.game ||
    (parsed.data.clientSeed !== undefined && existing.clientSeed !== parsed.data.clientSeed) ||
    existing.consumedAt ||
    existing.expiresAt <= new Date()
  ) {
    return NextResponse.json({ error: "That round request has already been used. Prepare a new round." }, { status: 409 });
  }
  return NextResponse.json({ commitment: {
    id: existing.id,
    requestId: existing.requestId,
    game: existing.game,
    serverSeedHash: existing.serverSeedHash,
    clientSeed: existing.clientSeed,
    nonce: existing.nonce,
  }, replayed: true });
}
