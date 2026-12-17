import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { profiles, users, wallets } from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { createDemoUser, demoModeEnabled } from "@/lib/demo-store";

const registerSchema = z.object({
  displayName: z.string().trim().min(1).max(48),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
});

export async function POST(request: Request) {
  if (!db) return NextResponse.json({ error: "Account registration is temporarily unavailable." }, { status: 503 });
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a name, valid email and password of at least 8 characters.", issues: parsed.error.flatten() }, { status: 400 });

  const displayName = parsed.data.displayName;
  const email = parsed.data.email.toLowerCase();
  const passwordHash = await hashPassword(parsed.data.password);\n  if (!db && demoModeEnabled) {\n    const user = createDemoUser({ name: displayName, email, passwordHash });\n    if (!user) return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });\n    return NextResponse.json({ created: true, mode: "DEMO", persistence: "PROCESS_MEMORY" }, { status: 201, headers: { "Cache-Control": "no-store" } });\n  }\n  if (!db) return NextResponse.json({ error: "Account registration is unavailable. Configure the database or enable local demo mode." }, { status: 503 });
  const userId = randomUUID();
  const base = (email.split("@")[0] || "player").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 15) || "player";
  const username = `${base}_${userId.replaceAll("-", "").slice(0, 6)}`;

  try {
    await db.transaction(async (tx) => {
      await tx.insert(users).values({ id: userId, name: displayName, email, passwordHash });
      await tx.insert(wallets).values({ userId, balance: 0 });
      await tx.insert(profiles).values({ userId, username, displayName });
    });
    return NextResponse.json({ created: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code === "23505") return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
    throw error;
  }
}
