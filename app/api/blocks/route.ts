import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { profiles, userBlocks } from "@/lib/db/schema";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const body = await request.json().catch(() => null) as { username?: string } | null;
  const username = body?.username?.trim().toLowerCase();
  if (!username) return NextResponse.json({ error: "Creator username is required." }, { status: 400 });
  const [target] = await db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.username, username)).limit(1);
  if (!target || target.userId === session.user.id) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  await db.insert(userBlocks).values({ blockerId: session.user.id, blockedId: target.userId }).onConflictDoNothing();
  return NextResponse.json({ blocked: true });
}
export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const body = await request.json().catch(() => null) as { username?: string } | null;
  const username = body?.username?.trim().toLowerCase();
  if (!username) return NextResponse.json({ error: "Creator username is required." }, { status: 400 });
  const [target] = await db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.username, username)).limit(1);
  if (!target) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  await db.delete(userBlocks).where(and(eq(userBlocks.blockerId, session.user.id), eq(userBlocks.blockedId, target.userId)));
  return NextResponse.json({ blocked: false });
}