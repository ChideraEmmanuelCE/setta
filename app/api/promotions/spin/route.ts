import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { tokenLedger, wallets } from "@/lib/db/schema";

const COOKIE = "setta-welcome-spin";
const SEGMENTS = [1000, 0, 1000, 0, 10000, 1000, 0, 1000, 0, 1000] as const;

type SpinPayload = { prize: number; nonce: string; exp: number; segmentIndex: number };

function secret() {
  return process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "";
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function encode(payload: SpinPayload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return body + "." + sign(body);
}

function decode(token: string): SpinPayload | null {
  const [body, signature] = token.split(".");
  if (!body || !signature || !secret()) return null;
  const expected = sign(body);
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SpinPayload;
    if (![0, 1000, 10000].includes(payload.prize) || !Number.isInteger(payload.exp) || payload.exp < Date.now()) return null;
    if (!Number.isInteger(payload.segmentIndex) || SEGMENTS[payload.segmentIndex] !== payload.prize) return null;
    if (typeof payload.nonce !== "string" || payload.nonce.length < 16) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  if (!secret()) return NextResponse.json({ error: "The welcome reward is not configured yet." }, { status: 503 });
  const body = await request.json().catch(() => null) as { action?: string } | null;
  if (!body || (body.action !== "spin" && body.action !== "claim")) {
    return NextResponse.json({ error: "Invalid reward request." }, { status: 400 });
  }

  const cookieStore = await cookies();
  if (body.action === "spin") {
    const session = await auth();
    const userId = session?.user?.id;
    if (userId && db) {
      const [priorSpin] = await db.select({ id: tokenLedger.id }).from(tokenLedger)
        .where(and(eq(tokenLedger.userId, userId), eq(tokenLedger.reference, `welcome-spin-account:${userId}`))).limit(1);
      if (priorSpin) return NextResponse.json({ error: "Your welcome spin has already been used." }, { status: 409 });
    }
    const existing = cookieStore.get(COOKIE)?.value;
    const existingPayload = existing ? decode(existing) : null;
    if (existingPayload) {
      return NextResponse.json({ prize: existingPayload.prize, segmentIndex: existingPayload.segmentIndex, reused: true });
    }

    const roll = randomInt(100);
    const prize = roll < 40 ? 0 : roll < 90 ? 1000 : 10000;
    const matchingSegments = SEGMENTS.map((value, index) => value === prize ? index : -1).filter(index => index >= 0);
    const segmentIndex = matchingSegments[randomInt(matchingSegments.length)];
    const token = encode({ prize, nonce: randomBytes(18).toString("hex"), exp: Date.now() + 30 * 60 * 1000, segmentIndex });
    const response = NextResponse.json({ prize, segmentIndex, reused: false });
    response.cookies.set(COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 60,
    });
    return response;
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in or create an account to claim your reward." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "The wallet is temporarily unavailable." }, { status: 503 });

  const payload = decode(cookieStore.get(COOKIE)?.value || "");
  if (!payload) return NextResponse.json({ error: "Your spin has expired. Please spin again." }, { status: 400 });

  try {
    const balance = await db.transaction(async tx => {
      await tx.insert(wallets).values({ userId, balance: 0 }).onConflictDoNothing();
      const [accountLock] = await tx.insert(tokenLedger).values({
        userId,
        amount: 0,
        kind: "PROMO_SPIN",
        reference: `welcome-spin-account:${userId}`,
        description: "Welcome wheel used, one spin per account",
      }).onConflictDoNothing().returning({ id: tokenLedger.id });
      if (!accountLock) {
        const [wallet] = await tx.select({ balance: wallets.balance }).from(wallets).where(eq(wallets.userId, userId)).limit(1);
        return { balance: wallet?.balance ?? 0, alreadyUsed: true };
      }

      const [tokenLock] = await tx.insert(tokenLedger).values({
        userId,
        amount: 0,
        kind: "PROMO_SPIN_TOKEN",
        reference: `welcome-spin-token:${payload.nonce}`,
        description: "Welcome wheel spin token claimed",
      }).onConflictDoNothing().returning({ id: tokenLedger.id });
      if (!tokenLock) throw new Error("WELCOME_SPIN_TOKEN_ALREADY_CLAIMED");

      if (payload.prize > 0) {
        const [grant] = await tx.insert(tokenLedger).values({
          userId,
          amount: payload.prize,
          kind: "PROMO_CREDIT",
          reference: `welcome-spin-reward:${payload.nonce}`,
          description: `Welcome wheel promotional reward: ${payload.prize} SC`,
        }).onConflictDoNothing().returning({ id: tokenLedger.id });
        if (!grant) throw new Error("WELCOME_SPIN_REWARD_ALREADY_RECORDED");
        await tx.update(wallets).set({
          balance: sql`${wallets.balance} + ${payload.prize}`,
          updatedAt: new Date(),
        }).where(eq(wallets.userId, userId));
      }
      const [wallet] = await tx.select({ balance: wallets.balance }).from(wallets).where(eq(wallets.userId, userId)).limit(1);
      return { balance: wallet?.balance ?? 0, alreadyUsed: false };
    });
    if (balance.alreadyUsed) {
      const response = NextResponse.json({ error: "Your welcome spin has already been used." }, { status: 409 });
      response.cookies.set(COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
      return response;
    }
    const response = NextResponse.json({ claimed: true, prize: payload.prize, balance: balance.balance });
    response.cookies.set(COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    if (error instanceof Error && error.message === "WELCOME_SPIN_TOKEN_ALREADY_CLAIMED") {
      return NextResponse.json({ error: "This welcome spin has already been claimed." }, { status: 409 });
    }
    return NextResponse.json({ error: "We could not credit the reward. Please try again." }, { status: 500 });
  }
}
