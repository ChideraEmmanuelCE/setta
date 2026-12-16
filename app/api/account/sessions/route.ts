import { NextResponse } from "next/server";
import { and, eq, gt, ne } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { sessions } from "@/lib/db/schema";

function readSessionToken(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const names = ["__Secure-authjs.session-token", "authjs.session-token", "__Secure-next-auth.session-token", "next-auth.session-token"];
  for (const name of names) {
    const match = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
    if (match) return decodeURIComponent(match.slice(name.length + 1));
  }
  return null;
}

export async function GET(request: Request) {
  const user = await auth();
  if (!user?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const currentToken = readSessionToken(request);
  const active = await db.select({ expires: sessions.expires, sessionToken: sessions.sessionToken })
    .from(sessions).where(and(eq(sessions.userId, user.user.id), gt(sessions.expires, new Date())));
  return NextResponse.json({
    sessions: active.map((session) => ({ current: !!currentToken && session.sessionToken === currentToken, expires: session.expires })),
    currentSessionAvailable: !!currentToken && active.some((session) => session.sessionToken === currentToken),
  }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request: Request) {
  const user = await auth();
  if (!user?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const currentToken = readSessionToken(request);
  if (!currentToken) return NextResponse.json({ error: "Current database session could not be identified. Sign out and back in before managing sessions." }, { status: 409 });
  const current = await db.select({ sessionToken: sessions.sessionToken }).from(sessions)
    .where(and(eq(sessions.userId, user.user.id), eq(sessions.sessionToken, currentToken))).limit(1);
  if (!current.length) return NextResponse.json({ error: "Your current session could not be verified." }, { status: 409 });
  const revoked = await db.delete(sessions).where(and(eq(sessions.userId, user.user.id), ne(sessions.sessionToken, currentToken))).returning({ sessionToken: sessions.sessionToken });
  return NextResponse.json({ revokedCount: revoked.length });
}
