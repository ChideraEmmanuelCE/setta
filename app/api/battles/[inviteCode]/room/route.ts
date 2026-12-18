import { randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { and, asc, count, desc, eq, gte, sum } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { decryptServerSeed, encryptServerSeed, getGameSelections, hashServerSeed, launchGames, resolveCommittedRound } from "@/lib/games/fairness";
import { isLaunchGameEnabled } from "@/lib/games/availability";
import { db } from "@/lib/db";
import { battleEvents, battleParticipants, battleRoundSessions, battleRoundSubmissions, battleRounds, battles, profiles } from "@/lib/db/schema";
import { demoModeEnabled, getDemoBattleRoom, runDemoBattleAction } from "@/lib/demo-store";

type Context = { params: Promise<{ inviteCode: string }> };

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("START") }),
  z.object({ action: z.literal("CANCEL") }),
  z.object({ action: z.literal("END") }),
  z.object({ action: z.literal("HEARTBEAT") }),
  z.object({ action: z.literal("PREPARE_ROUND") }),
  z.object({ action: z.literal("CHAT"), body: z.string().trim().min(1).max(240) }),
  z.object({ action: z.literal("REACTION"), body: z.enum(["CLAP", "FIRE", "HEART", "GG"]) }),
  z.object({ action: z.literal("PLAY_ROUND"), game: z.enum(launchGames), selection: z.string().trim().min(1).max(24).optional(), requestId: z.string().uuid() }),
]);

export async function GET(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to enter this battle room." }, { status: 401 });
  const { inviteCode } = await params;
  if (!db && demoModeEnabled) { const result=getDemoBattleRoom(inviteCode,session.user.id); return "error" in result?NextResponse.json({error:result.error},{status:result.status}):NextResponse.json({...result,mode:"DEMO"},{headers:{"Cache-Control":"no-store"}}); }
  if (!db) return NextResponse.json({error:"Database is not configured."},{status:503});
  let [battle] = await db.select({
    id: battles.id, inviteCode: battles.inviteCode, title: battles.title, game: battles.game,
    format: battles.format, durationMinutes: battles.durationMinutes, status: battles.status,
    hostId: battles.hostId, startsAt: battles.startsAt, endsAt: battles.endsAt,
  }).from(battles).where(eq(battles.inviteCode, inviteCode.toUpperCase())).limit(1);
  if (!battle) return NextResponse.json({ error: "Battle room not found." }, { status: 404 });

  if (battle.status === "LIVE" && battle.startsAt && Date.now() >= battle.startsAt.getTime() + battle.durationMinutes * 60_000) {
    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(battles).where(eq(battles.id, battle.id)).for("update").limit(1);
      if (current?.status === "LIVE" && current.startsAt && Date.now() >= current.startsAt.getTime() + current.durationMinutes * 60_000) {
        const endedAt = new Date();
        await tx.update(battles).set({ status: "COMPLETED", endsAt: endedAt }).where(eq(battles.id, current.id));
        await tx.insert(battleEvents).values({ battleId: current.id, userId: null, eventType: "SYSTEM", body: "The scheduled battle duration ended. The match is complete." });
        await tx.update(battleRoundSessions).set({ status: "CANCELLED", resolvedAt: endedAt }).where(and(eq(battleRoundSessions.battleId, current.id), eq(battleRoundSessions.status, "OPEN")));
      }
    });
    [battle] = await db.select({
      id: battles.id, inviteCode: battles.inviteCode, title: battles.title, game: battles.game,
      format: battles.format, durationMinutes: battles.durationMinutes, status: battles.status,
      hostId: battles.hostId, startsAt: battles.startsAt, endsAt: battles.endsAt,
    }).from(battles).where(eq(battles.id, battle.id)).limit(1);
    if (!battle) return NextResponse.json({ error: "Battle room not found." }, { status: 404 });
  }

  const participants = await db.select({
    userId: battleParticipants.userId,
    side: battleParticipants.side,
    lastSeenAt: battleParticipants.lastSeenAt,
    joinedAt: battleParticipants.joinedAt,
    displayName: profiles.displayName,
    username: profiles.username,
    isPublic: profiles.isPublic,
  }).from(battleParticipants)
    .leftJoin(profiles, eq(battleParticipants.userId, profiles.userId))
    .where(eq(battleParticipants.battleId, battle.id))
    .orderBy(asc(battleParticipants.joinedAt));

  if (!participants.some((participant) => participant.userId === session.user.id)) {
    return NextResponse.json({ error: "Only joined participants can view this room." }, { status: 403 });
  }

  const [activeRound] = await db.select({
    id: battleRoundSessions.id, roundNumber: battleRoundSessions.roundNumber,
    game: battleRoundSessions.game, status: battleRoundSessions.status,
    resultText: battleRoundSessions.resultText, createdAt: battleRoundSessions.createdAt,
  }).from(battleRoundSessions).where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "OPEN")))
    .orderBy(desc(battleRoundSessions.roundNumber)).limit(1);
  let activeRoundExpired = false;
  if (activeRound && Date.now() - activeRound.createdAt.getTime() > 60_000) {
    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(battleRoundSessions).where(eq(battleRoundSessions.id, activeRound!.id)).for("update").limit(1);
      if (current?.status === "OPEN" && Date.now() - current.createdAt.getTime() > 60_000) {
        const expiredAt = new Date();
        await tx.update(battleRoundSessions).set({ status: "CANCELLED", resolvedAt: expiredAt }).where(eq(battleRoundSessions.id, current.id));
        await tx.insert(battleEvents).values({ battleId: battle.id, userId: null, eventType: "SYSTEM", body: "Round " + current.roundNumber + " expired because not every player submitted in time." });
      }
    });
    activeRoundExpired = true;
  }
  let roundState = null;
  if (activeRound && !activeRoundExpired) {
    const [submitted] = await db.select({ value: count() }).from(battleRoundSubmissions)
      .where(eq(battleRoundSubmissions.roundId, activeRound.id));
    const [mine] = await db.select({ selection: battleRoundSubmissions.selection }).from(battleRoundSubmissions)
      .where(and(eq(battleRoundSubmissions.roundId, activeRound.id), eq(battleRoundSubmissions.userId, session.user.id))).limit(1);
    const [readyCount] = await db.select({ value: count() }).from(battleEvents)
      .where(and(eq(battleEvents.battleId, battle.id), eq(battleEvents.eventType, "ROUND_READY"), eq(battleEvents.body, activeRound.id)));
    const [myReady] = await db.select({ id: battleEvents.id }).from(battleEvents)
      .where(and(eq(battleEvents.battleId, battle.id), eq(battleEvents.userId, session.user.id), eq(battleEvents.eventType, "ROUND_READY"), eq(battleEvents.body, activeRound.id))).limit(1);
    const commitment = activeRound.resultText?.match(/^COMMIT\|([a-f0-9]{64})\|/i);
    const { resultText: _privateCommitment, ...publicRound } = activeRound;
    void _privateCommitment;
    roundState = {
      ...publicRound,
      commitmentHash: commitment?.[1] ?? null,
      submittedCount: submitted.value,
      readyCount: readyCount.value,
      hasReviewed: !!myReady,
      participantCount: participants.length,
      hasSubmitted: !!mine,
    };
  }

  const rounds = await db.select({
    id: battleRounds.id, game: battleRounds.game, selection: battleRounds.selection,
    outcome: battleRounds.outcome, points: battleRounds.points, createdAt: battleRounds.createdAt,
    displayName: profiles.displayName, username: profiles.username, isPublic: profiles.isPublic,
  }).from(battleRounds).leftJoin(profiles, eq(battleRounds.userId, profiles.userId))
    .where(eq(battleRounds.battleId, battle.id)).orderBy(desc(battleRounds.createdAt)).limit(40);
  const totals = await db.select({ userId: battleRounds.userId, points: sum(battleRounds.points) })
    .from(battleRounds).where(eq(battleRounds.battleId, battle.id)).groupBy(battleRounds.userId);
  const scores = participants.map((participant) => ({
    username: participant.isPublic ? participant.username : null,
    displayName: participant.displayName,
    side: participant.side,
    points: Number(totals.find((total) => total.userId === participant.userId)?.points ?? 0),
  }));

  const events = await db.select({
    id: battleEvents.id, eventType: battleEvents.eventType, body: battleEvents.body,
    createdAt: battleEvents.createdAt,
    displayName: profiles.displayName,
  }).from(battleEvents)
    .leftJoin(profiles, eq(battleEvents.userId, profiles.userId))
    .where(eq(battleEvents.battleId, battle.id))
    .orderBy(desc(battleEvents.createdAt)).limit(60);

  const [latestResolvedRound] = await db.select({ roundNumber: battleRoundSessions.roundNumber, game: battleRoundSessions.game, resultText: battleRoundSessions.resultText, resolvedAt: battleRoundSessions.resolvedAt })
    .from(battleRoundSessions).where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "RESOLVED")))
    .orderBy(desc(battleRoundSessions.roundNumber)).limit(1);
  const revealedProof = latestResolvedRound?.resultText?.match(/\s\|P1\|([a-f0-9]{64})\|([a-f0-9]{64})\|(\d+)(?:\|([A-Z0-9_]+))?$/i);
  const publicLatestResolvedRound = latestResolvedRound ? {
    ...latestResolvedRound,
    resultText: revealedProof ? latestResolvedRound.resultText!.slice(0, latestResolvedRound.resultText!.lastIndexOf(" |P1|")) : latestResolvedRound.resultText,
    fairnessProof: revealedProof ? {
      serverSeedHash: revealedProof[1],
      serverSeed: revealedProof[2],
      nonce: Number(revealedProof[3]),
      clientSeed: `${battle.id}:${latestResolvedRound.roundNumber}`,
      algorithm: "HMAC-SHA256",
      selection: revealedProof[4] && revealedProof[4] !== "PROMPT" && revealedProof[4] !== "SPIN" ? revealedProof[4] : null,
    } : null,
  } : null;

  const resolvedSessions = await db.select({
    roundNumber: battleRoundSessions.roundNumber,
    game: battleRoundSessions.game,
    resultText: battleRoundSessions.resultText,
    resolvedAt: battleRoundSessions.resolvedAt,
  }).from(battleRoundSessions)
    .where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "RESOLVED")))
    .orderBy(desc(battleRoundSessions.roundNumber)).limit(40);
  const fairnessHistory = resolvedSessions.map((resolved) => {
    const proof = resolved.resultText?.match(/\s\|P1\|([a-f0-9]{64})\|([a-f0-9]{64})\|(\d+)(?:\|([A-Z0-9_]+))?$/i);
    return {
      roundNumber: resolved.roundNumber,
      game: resolved.game,
      resultText: proof ? resolved.resultText!.slice(0, resolved.resultText!.lastIndexOf(" |P1|")) : resolved.resultText,
      resolvedAt: resolved.resolvedAt,
      fairnessProof: proof ? {
        serverSeedHash: proof[1],
        serverSeed: proof[2],
        nonce: Number(proof[3]),
        clientSeed: `${battle.id}:${resolved.roundNumber}`,
        algorithm: "HMAC-SHA256",
        selection: proof[4] && proof[4] !== "PROMPT" && proof[4] !== "SPIN" ? proof[4] : null,
      } : null,
    };
  });

  const usesTeams = battle.format !== "Open challenge";
  const sideTotals = ["A", "B"].map((side) => {
    const members = scores.filter((score) => score.side === side);
    return {
      side,
      points: members.reduce((total, member) => total + member.points, 0),
      members,
    };
  });
  const standings = usesTeams
    ? sideTotals
    : scores.map((score) => ({ side: score.side, points: score.points, members: [score] }));
  const highestScore = Math.max(0, ...standings.map((standing) => standing.points));
  const leaders = highestScore > 0 ? standings.filter((standing) => standing.points === highestScore) : [];
  const [resolvedRoundCount] = await db.select({ value: count() }).from(battleRoundSessions)
    .where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "RESOLVED")));
  const matchSummary = battle.status === "COMPLETED" ? {
    winnerNames: leaders.map((leader) => usesTeams
      ? `Side ${leader.side} · ${leader.members.map((member) => member.displayName || member.username || "Setta player").join(", ")}`
      : leader.members[0].displayName || leader.members[0].username || "Setta player"),
    winningScore: highestScore,
    isTie: leaders.length > 1,
    hasWinner: leaders.length > 0,
    roundsPlayed: resolvedRoundCount.value,
    endedAt: battle.endsAt,
  } : null;

  const { hostId, ...publicBattle } = battle;
  const safeParticipants = participants.map(({ userId, lastSeenAt, isPublic, ...participant }) => ({ ...participant, username: isPublic ? participant.username : null, isHost: userId === hostId, presence: Date.now() - lastSeenAt.getTime() < 45_000 ? "ONLINE" : "AWAY" }));
  return NextResponse.json({ battle: publicBattle, isHost: session?.user?.id === hostId, isParticipant: !!session?.user?.id && participants.some((participant) => participant.userId === session.user.id), participants: safeParticipants, scores, rounds: rounds.map(({ username, isPublic, ...round }) => ({ ...round, username: isPublic ? username : null })).reverse(), activeRound: roundState, latestResolvedRound: publicLatestResolvedRound, fairnessHistory, matchSummary, events: events.filter((event) => event.eventType !== "ROUND_READY").reverse() });
}

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to use the battle room." }, { status: 401 });
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid room action." }, { status: 400 });
  const { inviteCode } = await params;
  if (!db && demoModeEnabled) { const result=runDemoBattleAction(inviteCode,session.user.id,parsed.data); return "error" in result?NextResponse.json({error:result.error},{status:result.status}):NextResponse.json({...result,mode:"DEMO"}); }
  if (!db) return NextResponse.json({error:"Database is not configured."},{status:503});

  const result = await db.transaction(async (tx) => {
    const [battle] = await tx.select().from(battles)
      .where(eq(battles.inviteCode, inviteCode.toUpperCase())).for("update").limit(1);
    if (!battle) return { error: "Battle room not found.", status: 404 as const };
    if (!isLaunchGameEnabled(battle.game) && ["START", "PREPARE_ROUND", "PLAY_ROUND"].includes(parsed.data.action)) {
      return { error: "This battle uses a game that is not available in the current Setta release.", status: 403 as const };
    }
    if (battle.status === "LIVE" && battle.startsAt && Date.now() >= battle.startsAt.getTime() + battle.durationMinutes * 60_000) {
      const endedAt = new Date();
      await tx.update(battles).set({ status: "COMPLETED", endsAt: endedAt }).where(eq(battles.id, battle.id));
      await tx.insert(battleEvents).values({ battleId: battle.id, userId: null, eventType: "SYSTEM", body: "The scheduled battle duration ended. The match is complete." });
      await tx.update(battleRoundSessions).set({ status: "CANCELLED", resolvedAt: endedAt }).where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "OPEN")));
      return { error: "This battle has reached its time limit.", status: 409 as const };
    }

    const [participant] = await tx.select().from(battleParticipants)
      .where(and(eq(battleParticipants.battleId, battle.id), eq(battleParticipants.userId, session.user.id))).limit(1);
    if (!participant) return { error: "Only joined participants can use this room.", status: 403 as const };

    const action = parsed.data;
    if (action.action === "HEARTBEAT") {
      if (battle.status !== "OPEN" && battle.status !== "LIVE") {
        return { error: "Presence updates are closed for this battle.", status: 409 as const };
      }
      await tx.update(battleParticipants).set({ lastSeenAt: new Date() })
        .where(and(eq(battleParticipants.battleId, battle.id), eq(battleParticipants.userId, session.user.id)));
      return { ok: true };
    }
    if (action.action === "PREPARE_ROUND") {
      if (battle.status !== "LIVE") return { error: "Rounds can only be prepared while the battle is live.", status: 409 as const };
      const [existingRound] = await tx.select().from(battleRoundSessions)
        .where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "OPEN")))
        .orderBy(desc(battleRoundSessions.roundNumber)).limit(1);
      if (existingRound && Date.now() - existingRound.createdAt.getTime() > 60_000) {
        const expiredAt = new Date();
        await tx.update(battleRoundSessions).set({ status: "CANCELLED", resolvedAt: expiredAt }).where(eq(battleRoundSessions.id, existingRound.id));
        await tx.insert(battleEvents).values({ battleId: battle.id, userId: null, eventType: "SYSTEM", body: "Round " + existingRound.roundNumber + " expired before all players submitted." });
      } else if (existingRound) {
        let commitmentHash = existingRound.resultText?.match(/^COMMIT\|([a-f0-9]{64})\|/i)?.[1] ?? null;
        if (!commitmentHash) {
          const serverSeed = randomBytes(32).toString("hex");
          commitmentHash = hashServerSeed(serverSeed);
          const encryptedSeed = encryptServerSeed(serverSeed);
          await tx.update(battleRoundSessions).set({ resultText: `COMMIT|${commitmentHash}|${encryptedSeed}` }).where(eq(battleRoundSessions.id, existingRound.id));
        }
        const [alreadyReady] = await tx.select({ id: battleEvents.id }).from(battleEvents)
          .where(and(eq(battleEvents.battleId, battle.id), eq(battleEvents.userId, session.user.id), eq(battleEvents.eventType, "ROUND_READY"), eq(battleEvents.body, existingRound.id))).limit(1);
        if (!alreadyReady) {
          await tx.insert(battleEvents).values({ battleId: battle.id, userId: session.user.id, eventType: "ROUND_READY", body: existingRound.id });
        }
        return { prepared: true, roundNumber: existingRound.roundNumber, commitmentHash };
      }
      const [last] = await tx.select({ value: count() }).from(battleRoundSessions).where(eq(battleRoundSessions.battleId, battle.id));
      const serverSeed = randomBytes(32).toString("hex");
      const commitmentHash = hashServerSeed(serverSeed);
      const encryptedSeed = encryptServerSeed(serverSeed);
      const [created] = await tx.insert(battleRoundSessions).values({
        battleId: battle.id,
        roundNumber: last.value + 1,
        game: battle.game,
        resultText: `COMMIT|${commitmentHash}|${encryptedSeed}`,
      }).returning();
      await tx.insert(battleEvents).values({ battleId: battle.id, userId: session.user.id, eventType: "ROUND_READY", body: created.id });
      return { prepared: true, roundNumber: created.roundNumber, commitmentHash };
    }
    if (action.action === "PLAY_ROUND") {
      if (battle.status !== "LIVE") return { error: "Rounds can only be played while the battle is live.", status: 409 as const };
      if (action.game !== battle.game) return { error: "That game does not match this battle.", status: 400 as const };
      if ((launchGames as readonly string[]).includes(action.game)) {
        const allowedSelections = getGameSelections(action.game);
        if (allowedSelections.length && !action.selection) return { error: "Choose an option before playing this round.", status: 400 as const };
        if (allowedSelections.length && !allowedSelections.includes(action.selection ?? "")) return { error: "That choice is not available for this game.", status: 400 as const };
        if (!allowedSelections.length && action.selection) return { error: "This game does not accept a player choice.", status: 400 as const };
        const submittedSelection = action.selection ?? (action.game === "Lucky Spin" ? "SPIN" : "PROMPT");
        const [replayedSubmission] = await tx.select({
          userId: battleRoundSubmissions.userId,
          battleId: battleRoundSessions.battleId,
          game: battleRoundSessions.game,
          selection: battleRoundSubmissions.selection,
          roundNumber: battleRoundSessions.roundNumber,
          status: battleRoundSessions.status,
          resultNumber: battleRoundSessions.resultNumber,
          resultText: battleRoundSessions.resultText,
        })
          .from(battleRoundSubmissions)
          .innerJoin(battleRoundSessions, eq(battleRoundSubmissions.roundId, battleRoundSessions.id))
          .where(eq(battleRoundSubmissions.requestId, action.requestId)).limit(1);
        if (replayedSubmission) {
          const sameRequest = replayedSubmission.userId === session.user.id
            && replayedSubmission.battleId === battle.id
            && replayedSubmission.game === action.game
            && replayedSubmission.selection === submittedSelection;
          if (!sameRequest) {
            return { error: "This request ID was already used for a different round submission. Start a new round request.", status: 409 as const };
          }
          return {
            waiting: replayedSubmission.status === "OPEN",
            replayed: true,
            cancelled: replayedSubmission.status === "CANCELLED",
            roundNumber: replayedSubmission.roundNumber,
            resultNumber: replayedSubmission.resultNumber,
            outcome: replayedSubmission.resultText,
          };
        }
        const [recentRounds] = await tx.select({ value: count() }).from(battleRounds)
          .where(and(eq(battleRounds.battleId, battle.id), eq(battleRounds.userId, session.user.id), gte(battleRounds.createdAt, new Date(Date.now() - 60_000))));
        if (recentRounds.value >= 20) return { error: "You have played several rounds. Take a short break.", status: 429 as const };
        const [staleRound] = await tx.select().from(battleRoundSessions)
          .where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "OPEN")))
          .orderBy(desc(battleRoundSessions.roundNumber)).limit(1);
        if (staleRound && Date.now() - staleRound.createdAt.getTime() > 60_000) {
          const expiredAt = new Date();
          await tx.update(battleRoundSessions).set({ status: "CANCELLED", resolvedAt: expiredAt }).where(eq(battleRoundSessions.id, staleRound.id));
          await tx.insert(battleEvents).values({ battleId: battle.id, userId: null, eventType: "SYSTEM", body: "Round " + staleRound.roundNumber + " expired because not every player submitted in time." });
        }
        const [prior] = await tx.select({ roundId: battleRoundSubmissions.roundId, selection: battleRoundSubmissions.selection })
          .from(battleRoundSubmissions).innerJoin(battleRoundSessions, eq(battleRoundSubmissions.roundId, battleRoundSessions.id))
          .where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSubmissions.userId, session.user.id), eq(battleRoundSessions.status, "OPEN")))
          .orderBy(desc(battleRoundSessions.roundNumber)).limit(1);
        if (prior) {
          if (prior.selection !== submittedSelection) {
            return { error: "Your selection for this round is already locked. It cannot be changed after submission.", status: 409 as const };
          }
          return {
            waiting: true,
            alreadySubmitted: true,
            roundNumber: (await tx.select({ roundNumber: battleRoundSessions.roundNumber }).from(battleRoundSessions).where(eq(battleRoundSessions.id, prior.roundId)).limit(1))[0]?.roundNumber,
          };
        }
        const [round] = await tx.select().from(battleRoundSessions)
          .where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "OPEN")))
          .orderBy(desc(battleRoundSessions.roundNumber)).limit(1);
        if (!round) return { error: "Prepare the next round first so every player can see its fairness commitment.", status: 409 as const };
        const [roundReady] = await tx.select({ id: battleEvents.id }).from(battleEvents)
          .where(and(eq(battleEvents.battleId, battle.id), eq(battleEvents.userId, session.user.id), eq(battleEvents.eventType, "ROUND_READY"), eq(battleEvents.body, round.id))).limit(1);
        if (!roundReady) return { error: "Review the round commitment before submitting your choice.", status: 409 as const };
        const [participantTotal] = await tx.select({ value: count() }).from(battleParticipants)
          .where(eq(battleParticipants.battleId, battle.id));
        const [readyTotal] = await tx.select({ value: count() }).from(battleEvents)
          .where(and(eq(battleEvents.battleId, battle.id), eq(battleEvents.eventType, "ROUND_READY"), eq(battleEvents.body, round.id)));
        if (readyTotal.value < participantTotal.value) {
          return { error: "Waiting for every player to review the fairness commitment before submissions open.", status: 409 as const };
        }
        await tx.insert(battleRoundSubmissions).values({ roundId: round.id, userId: session.user.id, requestId: action.requestId, selection: submittedSelection });
        const [submitted] = await tx.select({ value: count() }).from(battleRoundSubmissions).where(eq(battleRoundSubmissions.roundId, round.id));
        const [total] = await tx.select({ value: count() }).from(battleParticipants).where(eq(battleParticipants.battleId, battle.id));
        if (submitted.value < total.value) return { waiting: true, roundNumber: round.roundNumber, submittedCount: submitted.value, participantCount: total.value };
        const commitmentParts = round.resultText?.split("|");
        if (commitmentParts?.length !== 3 || commitmentParts[0] !== "COMMIT") {
          return { error: "This round is missing its fairness commitment and cannot be resolved.", status: 500 as const };
        }
        const commitmentHash = commitmentParts[1];
        const serverSeed = decryptServerSeed(commitmentParts[2]);
        if (hashServerSeed(serverSeed) !== commitmentHash) {
          return { error: "The round fairness commitment could not be verified.", status: 500 as const };
        }
        const clientSeed = `${battle.id}:${round.roundNumber}`;
        const nonce = round.roundNumber;
        const submissions = await tx.select({ userId: battleRoundSubmissions.userId, selection: battleRoundSubmissions.selection })
          .from(battleRoundSubmissions)
          .innerJoin(battleParticipants, and(
            eq(battleParticipants.battleId, battle.id),
            eq(battleParticipants.userId, battleRoundSubmissions.userId),
          ))
          .where(eq(battleRoundSubmissions.roundId, round.id));
        if (submissions.length !== total.value) {
          return { error: "The round submissions do not match the current participant list. This round cannot be settled.", status: 409 as const };
        }
        const firstResolution = resolveCommittedRound({
          game: action.game,
          selection: getGameSelections(action.game).includes(submissions[0]?.selection ?? "") ? submissions[0]?.selection ?? undefined : undefined,
          serverSeed,
          clientSeed,
          nonce,
        });
        let resultNumber: number | null = null;
        let actual = "";
        let sharedOutcome = firstResolution.outcome;
        if (action.game === "Even or Odd") {
          const match = firstResolution.outcome.match(/The number was (\d+) \((EVEN|ODD)\)/);
          if (!match) return { error: "The committed result could not be interpreted.", status: 500 as const };
          resultNumber = Number(match[1]);
          actual = match[2];
          sharedOutcome = `The shared number is ${resultNumber} (${actual}).`;
        } else if (action.game === "Coin Flip") {
          const match = firstResolution.outcome.match(/The coin landed on (HEADS|TAILS)\./);
          if (!match) return { error: "The committed coin result could not be interpreted.", status: 500 as const };
          sharedOutcome = `The coin landed on ${match[1]}.`;
        } else if (action.game === "High or Low") {
          const match = firstResolution.outcome.match(/The card was (\d+)\./);
          if (!match) return { error: "The committed card result could not be interpreted.", status: 500 as const };
          sharedOutcome = `The card was ${match[1]}.${match[1] === "7" ? " Seven is a push." : ""}`;
        } else if (action.game === "Mystery Boxes") {
          const match = firstResolution.outcome.match(/The reward box was Box (\d+);/);
          if (!match) return { error: "The committed box result could not be interpreted.", status: 500 as const };
          sharedOutcome = `The reward box was Box ${match[1]}.`;
        } else if (action.game === "Safe Tiles") {
          const match = firstResolution.outcome.match(/Tile (\d+) was/);
          if (!match) return { error: "The committed tile result could not be interpreted.", status: 500 as const };
          sharedOutcome = `The trap tile was ${match[1]}.`;
        } else if (action.game === "Target Dice") {
          const match = firstResolution.outcome.match(/The dice rolled ([1-6]) \+ ([1-6]) = (\d+)\./);
          if (!match) return { error: "The committed dice result could not be interpreted.", status: 500 as const };
          sharedOutcome = `The dice rolled ${match[1]} + ${match[2]} = ${match[3]}.`;
        } else if (action.game === "Hot Seat Draw") {
          const match = firstResolution.outcome.match(/Seat (\d+) is in the hot seat\./);
          if (!match) return { error: "The committed seat result could not be interpreted.", status: 500 as const };
          sharedOutcome = `Seat ${match[1]} is in the hot seat.`;
        } else if (action.game === "Color Drop") {
          const match = firstResolution.outcome.match(/The drop landed on (RED|BLUE|YELLOW|GREEN)\./);
          if (!match) return { error: "The committed colour result could not be interpreted.", status: 500 as const };
          sharedOutcome = `The drop landed on ${match[1]}.`;
        }
        const resolvedAt = new Date();
        const revealedResult = `${sharedOutcome} |P1|${commitmentHash}|${serverSeed}|${nonce}|${submissions[0]?.selection ?? "PROMPT"}`;
        const [settledRound] = await tx.update(battleRoundSessions)
          .set({ resultNumber, resultText: revealedResult, status: "RESOLVED", resolvedAt })
          .where(and(eq(battleRoundSessions.id, round.id), eq(battleRoundSessions.status, "OPEN")))
          .returning({ id: battleRoundSessions.id });
        if (!settledRound) {
          return { error: "This round has already been settled. Refresh the battle room for its result.", status: 409 as const };
        }
        for (const submission of submissions) {
          const playerResolution = resolveCommittedRound({
            game: action.game,
            selection: getGameSelections(action.game).includes(submission.selection ?? "") ? submission.selection ?? undefined : undefined,
            serverSeed,
            clientSeed,
            nonce,
          });
          const points = playerResolution.points;
          const outcome = `Round ${round.roundNumber}: ${playerResolution.outcome}`;
          await tx.insert(battleRounds).values({ requestId: randomUUID(), roundId: round.id, battleId: battle.id, userId: submission.userId, game: action.game, selection: submission.selection, outcome, points });
        }
        await tx.insert(battleEvents).values({ battleId: battle.id, userId: null, eventType: "SYSTEM", body: "Round " + round.roundNumber + " resolved: " + sharedOutcome });
        const [mine] = await tx.select({ points: battleRounds.points, outcome: battleRounds.outcome }).from(battleRounds)
          .where(and(eq(battleRounds.roundId, round.id), eq(battleRounds.userId, session.user.id))).limit(1);
        return { waiting: false, roundNumber: round.roundNumber, resultNumber, actual, outcome: sharedOutcome, round: mine };
      }
    }
    if (action.action === "START") {
      if (battle.hostId !== session.user.id) return { error: "Only the host can start this battle.", status: 403 as const };
      if (battle.status !== "OPEN") return { error: "This battle is not open.", status: 409 as const };
      const [total] = await tx.select({ value: count() }).from(battleParticipants)
        .where(eq(battleParticipants.battleId, battle.id));
      const minimumParticipants = battle.format === "2 vs 2" ? 4 : 2;
      if (total.value < minimumParticipants) {
        return {
          error: battle.format === "2 vs 2"
            ? "A 2 vs 2 battle needs four participants before it can start."
            : "At least two participants are required to start.",
          status: 409 as const,
        };
      }
      await tx.update(battles).set({ status: "LIVE", startsAt: new Date() }).where(eq(battles.id, battle.id));
      await tx.insert(battleEvents).values({ battleId: battle.id, userId: session.user.id, eventType: "SYSTEM", body: "The host started the battle." });
      return { ok: true };
    }
    if (action.action === "CANCEL") {
      if (battle.hostId !== session.user.id) return { error: "Only the host can cancel this battle.", status: 403 as const };
      if (battle.status !== "OPEN") return { error: "Only an open battle can be cancelled.", status: 409 as const };
      const cancelledAt = new Date();
      await tx.update(battles).set({ status: "CANCELLED", endsAt: cancelledAt }).where(eq(battles.id, battle.id));
      await tx.insert(battleEvents).values({ battleId: battle.id, userId: session.user.id, eventType: "SYSTEM", body: "The host cancelled this battle before it started." });
      return { ok: true, cancelled: true };
    }
    if (action.action === "END") {
      if (battle.hostId !== session.user.id) return { error: "Only the host can end this battle.", status: 403 as const };
      if (battle.status !== "LIVE") return { error: "This battle is not live.", status: 409 as const };
      const endedAt = new Date();
      await tx.update(battles).set({ status: "COMPLETED", endsAt: endedAt }).where(eq(battles.id, battle.id));
      await tx.update(battleRoundSessions).set({ status: "CANCELLED", resolvedAt: endedAt }).where(and(eq(battleRoundSessions.battleId, battle.id), eq(battleRoundSessions.status, "OPEN")));
      await tx.insert(battleEvents).values({ battleId: battle.id, userId: session.user.id, eventType: "SYSTEM", body: "The host ended the battle." });
      return { ok: true };
    }
    if (action.action !== "CHAT" && action.action !== "REACTION") return { error: "Unsupported battle action.", status: 400 as const };
    if (battle.status !== "LIVE") return { error: "Chat and reactions are available while the battle is live.", status: 409 as const };

    const [recent] = await tx.select({ value: count() }).from(battleEvents)
      .where(and(
        eq(battleEvents.battleId, battle.id),
        eq(battleEvents.userId, session.user.id),
        gte(battleEvents.createdAt, new Date(Date.now() - 60_000)),
      ));
    if (recent.value >= 12) return { error: "Slow down for a moment before sending another update.", status: 429 as const };

    await tx.insert(battleEvents).values({
      battleId: battle.id,
      userId: session.user.id,
      eventType: action.action,
      body: action.body,
    });
    return { ok: true };
  });

  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
