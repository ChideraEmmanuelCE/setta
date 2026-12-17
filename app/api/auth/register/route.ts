import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { profiles, users, wallets } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createDemoUser, demoModeEnabled } from "@/lib/demo-store";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  displayName: z.string().trim().min(1).max(48),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
});

export async function POST(request: Request) {
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a name, valid email and password of at least 8 characters." }, { status: 400, headers: { "Cache-Control": "no-store" } });

  const displayName = parsed.data.displayName;
  const email = parsed.data.email.toLowerCase();
  if (!db && demoModeEnabled) {
    try {
      const passwordHash = await hashPassword(parsed.data.password);
      const user = createDemoUser({ name: displayName, email, passwordHash });
      if (!user) return NextResponse.json({ error: "An account with that email already exists. Sign in instead." }, { status: 409, headers: { "Cache-Control": "no-store" } });
      return NextResponse.json({ created: true, mode: "DEMO" }, { status: 201, headers: { "Cache-Control": "no-store" } });
    } catch {
      return NextResponse.json({ error: "Account creation failed. Please try again." }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  }

  if (!db) return NextResponse.json({ error: "Account services are not configured yet. Set up the Setta database before creating an account." }, { status: 503, headers: { "Cache-Control": "no-store" } });

  try {
    const passwordHash = await hashPassword(parsed.data.password);
    const userId = randomUUID();
    const base = (email.split("@")[0] || "player").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 15) || "player";
    const username = `${base}_${userId.replaceAll("-", "").slice(0, 6)}`;
    await db.transaction(async (tx) => {
      await tx.insert(users).values({ id: userId, name: displayName, email, passwordHash });
      await tx.insert(wallets).values({ userId, balance: 0 });
      await tx.insert(profiles).values({ userId, username, displayName });
    });
    return NextResponse.json({ created: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code === "23505") return NextResponse.json({ error: "An account with that email already exists. Sign in instead." }, { status: 409, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ error: "We couldn't create your account because the database is unavailable. Please try again shortly." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
