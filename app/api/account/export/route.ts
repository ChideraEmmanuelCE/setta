import { NextResponse } from "next/server";
import { eq, inArray, or } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  users, profiles, userPreferences, wallets, tokenLedger, creatorEarnings,
  follows, notifications, gamePlays, battles, battleParticipants, battleRounds,
  creatorDrafts, creatorAnnouncements, creatorPosts, creatorPostReactions,
  creatorPostComments, creatorPostReports, directConversations, directMessages,
  directMessageReports, userBlocks,
} from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  const [userRows, profileRows, preferenceRows, walletRows, ledgerRows, earningsRows,
    followingRows, followerRows, notificationRows, gameRows, hostedBattles,
    participationRows, roundRows, draftRows, announcementRows, postRows,
    reactionRows, commentRows, postReportRows, conversations, blockRows] = await Promise.all([
    db.select({ id: users.id, name: users.name, email: users.email, emailVerified: users.emailVerified, image: users.image }).from(users).where(eq(users.id, userId)),
    db.select().from(profiles).where(eq(profiles.userId, userId)),
    db.select().from(userPreferences).where(eq(userPreferences.userId, userId)),
    db.select().from(wallets).where(eq(wallets.userId, userId)),
    db.select().from(tokenLedger).where(eq(tokenLedger.userId, userId)),
    db.select().from(creatorEarnings).where(eq(creatorEarnings.creatorId, userId)),
    db.select().from(follows).where(eq(follows.followerId, userId)),
    db.select().from(follows).where(eq(follows.creatorId, userId)),
    db.select().from(notifications).where(eq(notifications.userId, userId)),
    db.select().from(gamePlays).where(eq(gamePlays.userId, userId)),
    db.select().from(battles).where(eq(battles.hostId, userId)),
    db.select().from(battleParticipants).where(eq(battleParticipants.userId, userId)),
    db.select().from(battleRounds).where(eq(battleRounds.userId, userId)),
    db.select().from(creatorDrafts).where(eq(creatorDrafts.creatorId, userId)),
    db.select().from(creatorAnnouncements).where(eq(creatorAnnouncements.creatorId, userId)),
    db.select().from(creatorPosts).where(eq(creatorPosts.authorId, userId)),
    db.select().from(creatorPostReactions).where(eq(creatorPostReactions.userId, userId)),
    db.select().from(creatorPostComments).where(eq(creatorPostComments.authorId, userId)),
    db.select().from(creatorPostReports).where(eq(creatorPostReports.reporterId, userId)),
    db.select().from(directConversations).where(or(eq(directConversations.participantOneId, userId), eq(directConversations.participantTwoId, userId))),
    db.select().from(userBlocks).where(eq(userBlocks.blockerId, userId)),
  ]);
  const conversationIds = conversations.map((item) => item.id);
  const [messageRows, messageReportRows] = conversationIds.length ? await Promise.all([
    db.select().from(directMessages).where(inArray(directMessages.conversationId, conversationIds)),
    db.select().from(directMessageReports).where(eq(directMessageReports.reporterId, userId)),
  ]) : [[], await db.select().from(directMessageReports).where(eq(directMessageReports.reporterId, userId))];

  const battleIds = [...new Set([...hostedBattles.map((item) => item.id), ...participationRows.map((item) => item.battleId)])];
  const battleRows = battleIds.length ? await db.select().from(battles).where(inArray(battles.id, battleIds)) : [];

  const payload = {
    export: { format: "Setta account data export", version: 1, generatedAt: new Date().toISOString(), note: "Authentication provider tokens, session tokens, other users' private account credentials, and internal moderation audit logs are excluded." },
    account: userRows[0] ?? null,
    profile: profileRows,
    preferences: preferenceRows,
    wallet: walletRows,
    tokenLedger: ledgerRows,
    creatorEarnings: earningsRows,
    following: followingRows,
    followers: followerRows,
    notifications: notificationRows,
    gamePlays: gameRows,
    battles: battleRows,
    battleParticipation: participationRows,
    battleRounds: roundRows,
    creatorDrafts: draftRows,
    creatorAnnouncements: announcementRows,
    creatorPosts: postRows,
    postReactions: reactionRows,
    postComments: commentRows,
    postReports: postReportRows,
    conversations,
    messages: messageRows,
    messageReports: messageReportRows,
    blockedUsers: blockRows,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="setta-account-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
