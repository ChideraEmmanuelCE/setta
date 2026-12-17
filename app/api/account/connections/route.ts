import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { accounts } from "@/lib/db/schema";
import { demoModeEnabled } from "@/lib/demo-store";

const labels: Record<string, string> = { google: "Google" };

export async function GET() {
  const user = await auth();
  if (!user?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db && demoModeEnabled) return NextResponse.json({connections:[],providers:{database:false,google:Boolean(process.env.AUTH_GOOGLE_ID&&process.env.AUTH_GOOGLE_SECRET),sportmonks:Boolean(process.env.SPORTMONKS_API_TOKEN),livekit:Boolean(process.env.LIVEKIT_URL&&process.env.LIVEKIT_API_KEY&&process.env.LIVEKIT_API_SECRET)},mode:"DEMO"});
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
