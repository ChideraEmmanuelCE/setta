import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { isSettaAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { adminAuditLogs, creatorEarnings, profiles } from "@/lib/db/schema";

async function getAdminSession() {
  const session = await auth();
  if (!session?.user?.id || !isSettaAdmin(session.user.email)) return null;
  return session;
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const database = db;
  if (!database) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  const pending = await database.select({
    id: creatorEarnings.id,
    creatorId: creatorEarnings.creatorId,
    username: profiles.username,
    displayName: profiles.displayName,
    amountMinor: creatorEarnings.amountMinor,
    currency: creatorEarnings.currency,
    source: creatorEarnings.source,
    description: creatorEarnings.description,
    createdAt: creatorEarnings.createdAt,
  }).from(creatorEarnings)
    .leftJoin(profiles, eq(profiles.userId, creatorEarnings.creatorId))
    .where(eq(creatorEarnings.status, "PENDING"))
    .orderBy(desc(creatorEarnings.createdAt))
    .limit(100);

  return NextResponse.json({ pending }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function PATCH(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const database = db;
  if (!database) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "A valid JSON body is required." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid review details." }, { status: 400 });
  }

  const { entryId, decision, reason } = body as Record<string, unknown>;
  if (typeof entryId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entryId)) {
    return NextResponse.json({ error: "A valid ledger entry ID is required." }, { status: 400 });
  }
  if (decision !== "AVAILABLE" && decision !== "HELD") {
    return NextResponse.json({ error: "Review decisions may only set an entry to AVAILABLE or HELD." }, { status: 400 });
  }
  if (typeof reason !== "string" || reason.trim().length < 5 || reason.trim().length > 200) {
    return NextResponse.json({ error: "Add a review reason between 5 and 200 characters." }, { status: 400 });
  }

  const result = await database.transaction(async (tx) => {
    const [entry] = await tx.update(creatorEarnings)
      .set({ status: decision, updatedAt: new Date() })
      .where(and(eq(creatorEarnings.id, entryId), eq(creatorEarnings.status, "PENDING")))
      .returning({
        id: creatorEarnings.id,
        creatorId: creatorEarnings.creatorId,
        amountMinor: creatorEarnings.amountMinor,
        currency: creatorEarnings.currency,
        status: creatorEarnings.status,
      });

    if (!entry) return null;

    await tx.insert(adminAuditLogs).values({
      actorUserId: session.user.id,
      action: "CREATOR_EARNING_REVIEWED",
      entityType: "CREATOR_EARNING",
      entityId: entry.id,
      details: JSON.stringify({ decision, reason: reason.trim() }),
    });
    return entry;
  });

  if (!result) {
    return NextResponse.json({ error: "This entry is no longer pending. Refresh the review queue." }, { status: 409 });
  }

  return NextResponse.json({ entry: result }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
