import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { follows, users } from "@/lib/db/schema";

type Context = { params: Promise<{ creatorId: string }> };

export async function POST(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in to follow creators." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { creatorId } = await params;
  if (creatorId === session.user.id) return NextResponse.json({ error: "You cannot follow yourself." }, { status: 400 });
  const [creator] = await db.select({ id: users.id }).from(users).where(eq(users.id, creatorId)).limit(1);
  if (!creator) return NextResponse.json({ error: "Creator not found." }, { status: 404 });
  await db.insert(follows).values({ followerId: session.user.id, creatorId }).onConflictDoNothing();
  return NextResponse.json({ following: true });
}

export async function DELETE(_request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const { creatorId } = await params;
  await db.delete(follows).where(and(eq(follows.followerId, session.user.id), eq(follows.creatorId, creatorId)));
  return NextResponse.json({ following: false });
}
