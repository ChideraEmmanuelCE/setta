import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { demoModeEnabled, getDemoProfile, saveDemoProfile } from "@/lib/demo-store";

const profileSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-z0-9_]+$/),
  displayName: z.string().trim().min(1).max(48),
  bio: z.string().max(160).default(""),
  category: z.string().max(32).default("Entertainment"),
  location: z.string().max(64).optional(),
  isPublic: z.boolean().default(true),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db && demoModeEnabled) return NextResponse.json({profile:getDemoProfile(session.user.id),mode:"DEMO"});
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, session.user.id)).limit(1);
  return NextResponse.json({ profile: profile ?? null });
}

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid profile details.", issues: parsed.error.flatten() }, { status: 400 });
  if (!db && demoModeEnabled) { const profile=saveDemoProfile(session.user.id,{...parsed.data,location:parsed.data.location??null}); return profile?NextResponse.json({profile,mode:"DEMO"}):NextResponse.json({error:"That username is already in use, or the demo profile is missing."},{status:409}); }
  if (!db) return NextResponse.json({error:"Database is not configured."},{status:503});
  try {
    const [profile] = await db.insert(profiles).values({ userId: session.user.id, ...parsed.data })
      .onConflictDoUpdate({ target: profiles.userId, set: { ...parsed.data, updatedAt: new Date() } }).returning();
    return NextResponse.json({ profile });
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    if (code === "23505") return NextResponse.json({ error: "That username is already in use. Choose another one." }, { status: 409 });
    throw error;
  }
}
