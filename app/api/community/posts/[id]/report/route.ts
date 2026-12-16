import { NextResponse } from "next/server";
import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { creatorPostReports, creatorPosts } from "@/lib/db/schema";

const reportSchema = z.object({
  reason: z.enum(["SPAM", "HARASSMENT", "HATE", "IMPERSONATION", "OTHER"]),
  details: z.string().trim().max(240).optional().default(""),
});

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to report a post." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Reporting is unavailable." }, { status: 503 });

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Invalid post." }, { status: 400 });
  const parsed = reportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid report reason." }, { status: 400 });

  const [post] = await db.select({ authorId: creatorPosts.authorId, isHidden: creatorPosts.isHidden }).from(creatorPosts)
    .where(eq(creatorPosts.id, id)).limit(1);
  if (!post || post.isHidden) return NextResponse.json({ error: "This post is no longer available." }, { status: 404 });
  if (post.authorId === session.user.id) return NextResponse.json({ error: "You cannot report your own post." }, { status: 400 });

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [recent] = await db.select({ value: count() }).from(creatorPostReports)
    .where(and(eq(creatorPostReports.reporterId, session.user.id), gte(creatorPostReports.createdAt, hourAgo)));
  if ((recent?.value ?? 0) >= 5) return NextResponse.json({ error: "You have reached the reporting limit. Try again later." }, { status: 429 });

  const [inserted] = await db.insert(creatorPostReports).values({
    postId: id, reporterId: session.user.id, reason: parsed.data.reason,
    details: parsed.data.details || null,
  }).onConflictDoNothing().returning({ postId: creatorPostReports.postId });
  if (!inserted) return NextResponse.json({ error: "You have already reported this post." }, { status: 409 });
  return NextResponse.json({ reported: true }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
