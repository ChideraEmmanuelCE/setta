import { NextResponse } from "next/server";
import { and, count, desc, eq, gte, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { creatorAnnouncements, follows, notifications, profiles, userPreferences } from "@/lib/db/schema";
import { createDemoAnnouncement, demoModeEnabled, getDemoProfile, listDemoAnnouncements } from "@/lib/demo-store";

const announcementSchema = z.object({
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(240),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db && demoModeEnabled) return NextResponse.json({announcements:listDemoAnnouncements(session.user.id),mode:"DEMO"});
  if (!db) return NextResponse.json({ error: "Announcement service is unavailable." }, { status: 503 });
  const items = await db.select({
    id: creatorAnnouncements.id, title: creatorAnnouncements.title, body: creatorAnnouncements.body,
    recipientCount: creatorAnnouncements.recipientCount, createdAt: creatorAnnouncements.createdAt,
  }).from(creatorAnnouncements).where(eq(creatorAnnouncements.creatorId, session.user.id))
    .orderBy(desc(creatorAnnouncements.createdAt)).limit(20);
  return NextResponse.json({ announcements: items }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = announcementSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Add a title and message (up to 240 characters)." }, { status: 400 });
  if (!db && demoModeEnabled) { const profile=getDemoProfile(session.user.id); if(!profile?.isPublic)return NextResponse.json({error:"Make your creator profile public before sending an announcement."},{status:403}); const announcement=createDemoAnnouncement(session.user.id,parsed.data); return NextResponse.json({announcement,mode:"DEMO"},{status:201}); }
  if (!db) return NextResponse.json({error:"Announcement service requires a database outside demo mode."},{status:503});

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [recentSends] = await db.select({ value: count() }).from(creatorAnnouncements)
    .where(and(eq(creatorAnnouncements.creatorId, session.user.id), gte(creatorAnnouncements.createdAt, oneHourAgo)));
  if (recentSends.value >= 3) {
    return NextResponse.json({ error: "You have reached the limit of 3 announcements per hour. Try again later." }, { status: 429 });
  }

  const [profile] = await db.select({ username: profiles.username, displayName: profiles.displayName, isPublic: profiles.isPublic })
    .from(profiles).where(eq(profiles.userId, session.user.id)).limit(1);
  if (!profile?.isPublic) return NextResponse.json({ error: "Make your creator profile public before sending an announcement." }, { status: 403 });

  const audience = await db.select({ userId: follows.followerId })
    .from(follows)
    .leftJoin(userPreferences, eq(userPreferences.userId, follows.followerId))
    .where(and(
      eq(follows.creatorId, session.user.id),
      or(eq(userPreferences.creatorActivity, true), isNull(userPreferences.userId)),
    )).limit(500);
  if (!audience.length) return NextResponse.json({ error: "No followers currently have creator activity notifications enabled." }, { status: 400 });

  const result = await db.transaction(async (tx) => {
    const [announcement] = await tx.insert(creatorAnnouncements).values({
      creatorId: session.user.id!, title: parsed.data.title, body: parsed.data.body, recipientCount: audience.length,
    }).returning({
      id: creatorAnnouncements.id, title: creatorAnnouncements.title, body: creatorAnnouncements.body,
      recipientCount: creatorAnnouncements.recipientCount, createdAt: creatorAnnouncements.createdAt,
    });
    for (let offset = 0; offset < audience.length; offset += 100) {
      await tx.insert(notifications).values(audience.slice(offset, offset + 100).map((person) => ({
        userId: person.userId,
        type: "CREATOR_ANNOUNCEMENT",
        title: parsed.data.title,
        body: parsed.data.body,
      })));
    }
    return announcement;
  });
  return NextResponse.json({ announcement: result }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
