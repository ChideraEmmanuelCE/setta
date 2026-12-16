import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { adminAuditLogs, creatorPostReports, creatorPosts, profiles, users } from "@/lib/db/schema";

function isModerator(email?: string | null) {
  const allowed = (process.env.SETTA_ADMIN_EMAILS || "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  return Boolean(email && allowed.includes(email.toLowerCase()));
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!isModerator(session.user.email)) return NextResponse.json({ error: "Moderator access required." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Moderation is unavailable." }, { status: 503 });

  const reports = await db.select({
    postId: creatorPostReports.postId, reporterId: creatorPostReports.reporterId,
    reason: creatorPostReports.reason, details: creatorPostReports.details,
    status: creatorPostReports.status, reportedAt: creatorPostReports.createdAt,
    postBody: creatorPosts.body, postHidden: creatorPosts.isHidden,
    authorName: profiles.displayName, authorUsername: profiles.username,
    reporterName: users.name,
  }).from(creatorPostReports)
    .innerJoin(creatorPosts, eq(creatorPosts.id, creatorPostReports.postId))
    .innerJoin(profiles, eq(profiles.userId, creatorPosts.authorId))
    .innerJoin(users, eq(users.id, creatorPostReports.reporterId))
    .where(eq(creatorPostReports.status, "OPEN"))
    .orderBy(desc(creatorPostReports.createdAt)).limit(100);

  return NextResponse.json({ reports }, { headers: { "Cache-Control": "private, no-store" } });
}

const decisionSchema = z.object({
  postId: z.string().uuid(),
  reporterId: z.string().min(1).max(256),
  decision: z.enum(["DISMISS", "HIDE_POST"]),
});

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!isModerator(session.user.email)) return NextResponse.json({ error: "Moderator access required." }, { status: 403 });
  if (!db) return NextResponse.json({ error: "Moderation is unavailable." }, { status: 503 });
  const parsed = decisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid moderation decision." }, { status: 400 });

  const { postId, reporterId, decision } = parsed.data;
  const reviewedAt = new Date();
  const reviewed = await db.transaction(async (tx) => {
    const [report] = await tx.select({ status: creatorPostReports.status }).from(creatorPostReports)
      .where(and(eq(creatorPostReports.postId, postId), eq(creatorPostReports.reporterId, reporterId))).limit(1);
    if (!report || report.status !== "OPEN") return false;

    if (decision === "HIDE_POST") {
      const [post] = await tx.update(creatorPosts).set({ isHidden: true, updatedAt: reviewedAt })
        .where(eq(creatorPosts.id, postId)).returning({ id: creatorPosts.id });
      if (!post) return false;
      await tx.update(creatorPostReports).set({ status: "RESOLVED", reviewedAt })
        .where(eq(creatorPostReports.postId, postId));
    } else {
      await tx.update(creatorPostReports).set({ status: "DISMISSED", reviewedAt })
        .where(and(eq(creatorPostReports.postId, postId), eq(creatorPostReports.reporterId, reporterId)));
    }

    await tx.insert(adminAuditLogs).values({
      actorUserId: session.user.id, action: decision === "HIDE_POST" ? "COMMUNITY_POST_HIDDEN" : "COMMUNITY_REPORT_DISMISSED",
      entityType: "CREATOR_POST", entityId: postId,
      details: JSON.stringify({ reporterId, decision }),
    });
    return true;
  });
  if (!reviewed) return NextResponse.json({ error: "This report has already been reviewed or no longer exists." }, { status: 404 });

  return NextResponse.json({ reviewed: true, decision }, { headers: { "Cache-Control": "private, no-store" } });
}
