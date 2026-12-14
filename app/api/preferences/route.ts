import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { userPreferences } from "@/lib/db/schema";

const preferencesSchema = z.object({
  battleInvites: z.boolean(),
  creatorActivity: z.boolean(),
  productUpdates: z.boolean(),
  activityVisible: z.boolean(),
  creatorDiscoverable: z.boolean(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, session.user.id)).limit(1);
  return NextResponse.json({ preferences: preferences ?? { battleInvites: true, creatorActivity: true, productUpdates: false, activityVisible: true, creatorDiscoverable: true } });
}

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const parsed = preferencesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid preferences.", issues: parsed.error.flatten() }, { status: 400 });
  const [preferences] = await db.insert(userPreferences).values({ userId: session.user.id, ...parsed.data })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { ...parsed.data, updatedAt: new Date() } }).returning();
  return NextResponse.json({ preferences });
}
