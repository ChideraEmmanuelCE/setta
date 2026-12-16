import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { creatorEarnings } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to view creator earnings." }, { status: 401 });
  }
  if (!db) {
    return NextResponse.json({ error: "Creator earnings are temporarily unavailable." }, { status: 503 });
  }

  const [entries, totals] = await Promise.all([
    db.select({
      id: creatorEarnings.id,
      amountMinor: creatorEarnings.amountMinor,
      currency: creatorEarnings.currency,
      source: creatorEarnings.source,
      status: creatorEarnings.status,
      description: creatorEarnings.description,
      createdAt: creatorEarnings.createdAt,
    }).from(creatorEarnings)
      .where(eq(creatorEarnings.creatorId, session.user.id))
      .orderBy(desc(creatorEarnings.createdAt))
      .limit(50),
    db.select({
      currency: creatorEarnings.currency,
      status: creatorEarnings.status,
      totalMinor: sql<string>`coalesce(sum(${creatorEarnings.amountMinor}), 0)::text`,
      entryCount: sql<number>`count(*)::int`,
    }).from(creatorEarnings)
      .where(eq(creatorEarnings.creatorId, session.user.id))
      .groupBy(creatorEarnings.currency, creatorEarnings.status),
  ]);

  return NextResponse.json({
    ledger: {
      entries,
      totals,
      payoutsEnabled: false,
      payoutRequestsEnabled: false,
      message: "Creator payouts are not enabled. Only verified platform revenue can be recorded in this ledger.",
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}
