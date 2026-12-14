import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { tokenLedger, wallets } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, session.user.id)).limit(1);
  const entries = await db.select({
    id: tokenLedger.id,
    amount: tokenLedger.amount,
    kind: tokenLedger.kind,
    description: tokenLedger.description,
    createdAt: tokenLedger.createdAt,
  }).from(tokenLedger).where(eq(tokenLedger.userId, session.user.id)).orderBy(desc(tokenLedger.createdAt)).limit(30);
  return NextResponse.json({ balance: wallet?.balance ?? 0, entries });
}

// No client-side mint, deposit, withdrawal, or balance-adjustment endpoint exists by design.
