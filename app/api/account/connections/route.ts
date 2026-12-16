import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { accounts } from "@/lib/db/schema";

const labels: Record<string, string> = { google: "Google" };

export async function GET() {
  const user = await auth();
  if (!user?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const linked = await db.select({ provider: accounts.provider, type: accounts.type })
    .from(accounts).where(eq(accounts.userId, user.user.id));
  return NextResponse.json({
    connections: linked.map((item) => ({
      provider: item.provider,
      label: labels[item.provider] ?? "External sign-in",
      type: item.type,
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
