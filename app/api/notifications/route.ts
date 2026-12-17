import { NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { demoModeEnabled } from "@/lib/demo-store";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db && demoModeEnabled) return NextResponse.json({notifications:[],unreadCount:0,mode:"DEMO"});
  if (!db && demoModeEnabled) { const body=await request.json().catch(()=>null) as {id?:string;markAllRead?:boolean}|null; if(!body||(!body.id&&body.markAllRead!==true))return NextResponse.json({error:"Provide a notification ID or markAllRead: true."},{status:400}); return NextResponse.json({updated:0,mode:"DEMO"}); }
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const items = await db.select().from(notifications)
    .where(eq(notifications.userId, session.user.id))
    .orderBy(desc(notifications.createdAt)).limit(50);
  return NextResponse.json({ notifications: items, unreadCount: items.filter(item => !item.readAt).length });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  const body = await request.json().catch(() => null) as { id?: string; markAllRead?: boolean } | null;
  if (!body || (!body.id && body.markAllRead !== true)) {
    return NextResponse.json({ error: "Provide a notification ID or markAllRead: true." }, { status: 400 });
  }
  const now = new Date();
  if (body.markAllRead) {
    const updated = await db.update(notifications).set({ readAt: now })
      .where(and(eq(notifications.userId, session.user.id), isNull(notifications.readAt))).returning({ id: notifications.id });
    return NextResponse.json({ updated: updated.length });
  }
  const updated = await db.update(notifications).set({ readAt: now })
    .where(and(eq(notifications.id, body.id!), eq(notifications.userId, session.user.id))).returning({ id: notifications.id });
  if (!updated.length) return NextResponse.json({ error: "Notification not found." }, { status: 404 });
  return NextResponse.json({ updated: 1 });
}
