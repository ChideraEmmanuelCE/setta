import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { battleParticipants, battles, profiles } from "@/lib/db/schema";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { launchGames } from "@/lib/games/fairness";
import { isLaunchGameEnabled } from "@/lib/games/availability";
import { createDemoBattle, demoModeEnabled, getDemoProfile, listDemoBattles } from "@/lib/demo-store";

const createBattleSchema = z.object({
  title: z.string().trim().min(3).max(72),
  game: z.enum(launchGames),
  category: z.enum(["Sports", "Gaming", "Music", "Lifestyle", "Trivia", "Creator challenge"]).default("Creator challenge"),
  format: z.enum(["1 vs 1", "2 vs 2", "Open challenge"]).default("1 vs 1"),
  visibility: z.enum(["PUBLIC", "INVITE_ONLY"]).default("PUBLIC"),
  durationMinutes: z.number().int().min(3).max(15),
});

export async function GET() {
  if (!db && demoModeEnabled) return NextResponse.json({ battles: listDemoBattles().map((battle) => ({ id:battle.id, inviteCode:battle.inviteCode, title:battle.title, game:battle.game, category:battle.category, format:battle.format, status:battle.status, createdAt:battle.createdAt, hostName:getDemoProfile(battle.hostId)?.displayName ?? "Setta player", participantCount:battle.participants.length, capacity:battle.format === "2 vs 2" ? 4 : battle.format === "Open challenge" ? 20 : 2 })) });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const rows = await db.select({
    id: battles.id,
    inviteCode: battles.inviteCode,
    title: battles.title,
    game: battles.game,
    category: battles.category,
    format: battles.format,
    status: battles.status,
    createdAt: battles.createdAt,
    hostName: sql<string>`CASE WHEN ${profiles.isPublic} THEN ${profiles.displayName} ELSE 'Setta creator' END`,
    participantCount: count(battleParticipants.userId),
  }).from(battles)
    .leftJoin(profiles, eq(battles.hostId, profiles.userId))
    .leftJoin(battleParticipants, eq(battleParticipants.battleId, battles.id))
    .where(and(eq(battles.status, "OPEN"), eq(battles.visibility, "PUBLIC")))
    .groupBy(battles.id, profiles.displayName, profiles.isPublic)
    .orderBy(desc(battles.createdAt)).limit(50);
  return NextResponse.json({ battles: rows.map((battle) => ({
    ...battle,
    capacity: battle.format === "2 vs 2" ? 4 : battle.format === "Open challenge" ? 20 : 2,
  })) });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to create a battle." }, { status: 401 });

  const parsed = createBattleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid battle details.", issues: parsed.error.flatten() }, { status: 400 });
  if (!isLaunchGameEnabled(parsed.data.game)) return NextResponse.json({ error: "Battles can only use games available in the current Setta release." }, { status: 403 });
  if (!db && demoModeEnabled) { const battle=createDemoBattle({hostId:session.user.id,...parsed.data}); return battle?NextResponse.json({battle,mode:"DEMO"},{status:201}):NextResponse.json({error:"Demo account not found."},{status:404}); }
  if (!db) return NextResponse.json({error:"Database is not configured."},{status:503});

  const inviteCode = crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  const battle = await db.transaction(async (tx) => {
    const [created] = await tx.insert(battles).values({
      hostId: session.user.id,
      inviteCode,
      title: parsed.data.title,
      game: parsed.data.game,
      category: parsed.data.category,
      format: parsed.data.format,
      visibility: parsed.data.visibility,
      durationMinutes: parsed.data.durationMinutes,
      status: "OPEN",
    }).returning();
    await tx.insert(battleParticipants).values({ battleId: created.id, userId: session.user.id, side: "A" }).onConflictDoNothing();
    return created;
  });
  return NextResponse.json({ battle }, { status: 201 });
}
