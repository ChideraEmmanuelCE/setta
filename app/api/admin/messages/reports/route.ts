import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { adminAuditLogs, directMessages, directMessageReports, profiles, users } from "@/lib/db/schema";

function isModerator(email?:string|null){const allowed=(process.env.SETTA_ADMIN_EMAILS||"").split(",").map(v=>v.trim().toLowerCase()).filter(Boolean);return Boolean(email&&allowed.includes(email.toLowerCase()));}
export async function GET(){
 const session=await auth();if(!session?.user?.id)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!isModerator(session.user.email))return NextResponse.json({error:"Moderator access required."},{status:403});
 if(!db)return NextResponse.json({error:"Moderation unavailable."},{status:503});
 const reports=await db.select({messageId:directMessageReports.messageId,reporterId:directMessageReports.reporterId,reason:directMessageReports.reason,details:directMessageReports.details,reportedAt:directMessageReports.createdAt,messageBody:directMessages.body,senderId:directMessages.senderId,senderName:profiles.displayName,senderUsername:profiles.username,reporterName:users.name})
 .from(directMessageReports).innerJoin(directMessages,eq(directMessages.id,directMessageReports.messageId))
 .innerJoin(profiles,eq(profiles.userId,directMessages.senderId)).innerJoin(users,eq(users.id,directMessageReports.reporterId))
 .where(eq(directMessageReports.status,"OPEN")).orderBy(desc(directMessageReports.createdAt)).limit(100);
 return NextResponse.json({reports},{headers:{"Cache-Control":"private, no-store"}});
}
const decisionSchema=z.object({messageId:z.string().uuid(),reporterId:z.string().min(1).max(256),decision:z.enum(["DISMISS","HIDE_MESSAGE"])});
export async function PATCH(request:Request){
 const session=await auth();if(!session?.user?.id)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!isModerator(session.user.email))return NextResponse.json({error:"Moderator access required."},{status:403});
 if(!db)return NextResponse.json({error:"Moderation unavailable."},{status:503});
 const parsed=decisionSchema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Invalid moderation decision."},{status:400});
 const {messageId,reporterId,decision}=parsed.data;const reviewedAt=new Date();
 const reviewed=await db.transaction(async tx=>{
  const [report]=await tx.select({status:directMessageReports.status}).from(directMessageReports).where(and(eq(directMessageReports.messageId,messageId),eq(directMessageReports.reporterId,reporterId))).limit(1);
  if(!report||report.status!=="OPEN")return false;
  if(decision==="HIDE_MESSAGE"){
   const [message]=await tx.update(directMessages).set({isHidden:true}).where(eq(directMessages.id,messageId)).returning({id:directMessages.id});
   if(!message)return false;
   await tx.update(directMessageReports).set({status:"RESOLVED",reviewedAt}).where(eq(directMessageReports.messageId,messageId));
  }else await tx.update(directMessageReports).set({status:"DISMISSED",reviewedAt}).where(and(eq(directMessageReports.messageId,messageId),eq(directMessageReports.reporterId,reporterId)));
  await tx.insert(adminAuditLogs).values({actorUserId:session.user.id,action:decision==="HIDE_MESSAGE"?"DIRECT_MESSAGE_HIDDEN":"DIRECT_MESSAGE_REPORT_DISMISSED",entityType:"DIRECT_MESSAGE",entityId:messageId,details:JSON.stringify({reporterId,decision})});
  return true;
 });
 if(!reviewed)return NextResponse.json({error:"Report already reviewed or unavailable."},{status:404});
 return NextResponse.json({reviewed:true,decision},{headers:{"Cache-Control":"private, no-store"}});
}