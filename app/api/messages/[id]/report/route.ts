import { NextResponse } from "next/server";
import { and, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { directConversations, directMessages, directMessageReports } from "@/lib/db/schema";

type Context = { params: Promise<{ id: string }> };
const schema = z.object({ reason: z.enum(["SPAM","HARASSMENT","HATE","IMPERSONATION","THREATS","OTHER"]), details: z.string().trim().max(240).optional() });

export async function POST(request: Request, context: Context) {
 const session=await auth();
 if(!session?.user?.id)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!db)return NextResponse.json({error:"Reporting is unavailable."},{status:503});
 const {id}=await context.params;
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"Choose a valid report reason."},{status:400});
 const [message]=await db.select().from(directMessages).where(eq(directMessages.id,id)).limit(1);
 if(!message||message.isHidden)return NextResponse.json({error:"Message not found."},{status:404});
 if(message.senderId===session.user.id)return NextResponse.json({error:"You cannot report your own message."},{status:400});
 const [conversation]=await db.select().from(directConversations).where(eq(directConversations.id,message.conversationId)).limit(1);
 if(!conversation||(conversation.participantOneId!==session.user.id&&conversation.participantTwoId!==session.user.id))return NextResponse.json({error:"Message not found."},{status:404});
 const since=new Date(Date.now()-60*60*1000);
 const recent=await db.select({messageId:directMessageReports.messageId}).from(directMessageReports).where(and(eq(directMessageReports.reporterId,session.user.id),gte(directMessageReports.createdAt,since))).limit(5);
 if(recent.length>=5)return NextResponse.json({error:"Report limit reached. Try again later."},{status:429});
 const [saved]=await db.insert(directMessageReports).values({messageId:id,reporterId:session.user.id,reason:parsed.data.reason,details:parsed.data.details||null}).onConflictDoNothing().returning({messageId:directMessageReports.messageId});
 if(!saved)return NextResponse.json({error:"You have already reported this message."},{status:409});
 return NextResponse.json({reported:true},{status:201});
}