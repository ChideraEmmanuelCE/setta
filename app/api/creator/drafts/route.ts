import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { creatorDrafts } from "@/lib/db/schema";
import { deleteDemoDraft, demoModeEnabled, listDemoDrafts, saveDemoDraft } from "@/lib/demo-store";

const draftSchema = z.object({
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(2000),
});

async function getUser() {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function GET() {
  const userId = await getUser();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db && demoModeEnabled) return NextResponse.json({drafts:listDemoDrafts(userId),mode:"DEMO"});
  if (!db) return NextResponse.json({ error: "Creator drafts are unavailable until the database is configured." }, { status: 503 });
  const drafts = await db.select({
    id: creatorDrafts.id, title: creatorDrafts.title, body: creatorDrafts.body,
    status: creatorDrafts.status, createdAt: creatorDrafts.createdAt, updatedAt: creatorDrafts.updatedAt,
  }).from(creatorDrafts).where(eq(creatorDrafts.creatorId, userId))
    .orderBy(desc(creatorDrafts.updatedAt)).limit(30);
  return NextResponse.json({ drafts }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const userId = await getUser();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const parsed = draftSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Add a title and content (up to 2,000 characters)." }, { status: 400 });
  if (!db && demoModeEnabled) { const draft=saveDemoDraft(userId,parsed.data); return NextResponse.json({draft,mode:"DEMO"},{status:201}); }
  if (!db) return NextResponse.json({error:"Creator drafts require a database outside demo mode."},{status:503});
  const [draft] = await db.insert(creatorDrafts).values({
    creatorId: userId, title: parsed.data.title, body: parsed.data.body, status: "DRAFT",
  }).returning({ id: creatorDrafts.id, title: creatorDrafts.title, body: creatorDrafts.body, status: creatorDrafts.status, createdAt: creatorDrafts.createdAt, updatedAt: creatorDrafts.updatedAt });
  return NextResponse.json({ draft }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  const userId = await getUser();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => null) as ({ id?: string } & Partial<z.infer<typeof draftSchema>>) | null;
  if (!body?.id) return NextResponse.json({ error: "A draft ID is required." }, { status: 400 });
  const parsed = draftSchema.safeParse({ title: body.title, body: body.body });
  if (!parsed.success) return NextResponse.json({ error: "Add a title and content (up to 2,000 characters)." }, { status: 400 });
  if (!db && demoModeEnabled) { const draft=saveDemoDraft(userId,parsed.data,body.id); return draft?NextResponse.json({draft,mode:"DEMO"}):NextResponse.json({error:"Draft not found or no longer editable."},{status:404}); }
  if (!db) return NextResponse.json({error:"Creator drafts require a database outside demo mode."},{status:503});
  const [draft] = await db.update(creatorDrafts).set({
    title: parsed.data.title, body: parsed.data.body, updatedAt: new Date(),
  }).where(and(eq(creatorDrafts.id, body.id), eq(creatorDrafts.creatorId, userId), eq(creatorDrafts.status, "DRAFT")))
    .returning({ id: creatorDrafts.id, title: creatorDrafts.title, body: creatorDrafts.body, status: creatorDrafts.status, createdAt: creatorDrafts.createdAt, updatedAt: creatorDrafts.updatedAt });
  if (!draft) return NextResponse.json({ error: "Draft not found or no longer editable." }, { status: 404 });
  return NextResponse.json({ draft }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(request: Request) {
  const userId = await getUser();
  if (!userId) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => null) as { id?: string } | null;
  if (!body?.id) return NextResponse.json({ error: "A draft ID is required." }, { status: 400 });
  if (!db && demoModeEnabled) return deleteDemoDraft(userId,body.id)?NextResponse.json({deleted:true,mode:"DEMO"}):NextResponse.json({error:"Draft not found."},{status:404});
  if (!db) return NextResponse.json({error:"Creator drafts require a database outside demo mode."},{status:503});
  const deleted = await db.delete(creatorDrafts).where(and(
    eq(creatorDrafts.id, body.id), eq(creatorDrafts.creatorId, userId), eq(creatorDrafts.status, "DRAFT"),
  )).returning({ id: creatorDrafts.id });
  if (!deleted.length) return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
