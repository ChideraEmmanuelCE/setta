import { randomBytes, randomUUID, createHash } from "node:crypto";

export const demoModeEnabled = process.env.SETTA_DEMO_MODE === "true" && !process.env.DATABASE_URL;

export type DemoUser = { id:string; name:string; email:string; passwordHash:string; image:null };
export type DemoProfile = { userId:string; username:string; displayName:string; bio:string; category:string; location:string|null; isPublic:boolean; createdAt:Date; updatedAt:Date };
export type DemoBattle = {
  id:string; inviteCode:string; hostId:string; title:string; game:string; category:string;
  format:string; visibility:string; durationMinutes:number; status:string;
  createdAt:Date; startsAt:Date|null; endsAt:Date|null;
  participants:{userId:string;side:"A"|"B";joinedAt:Date;lastSeenAt:Date}[];
  events:{id:string;userId:string|null;eventType:string;body:string;createdAt:Date}[];
  rounds:{id:string;roundNumber:number;game:string;selection:string|null;outcome:string;points:number;createdAt:Date;userId:string}[];
  activeRound: DemoBattleRound|null;
  resolvedRounds: DemoResolvedBattleRound[];
};
export type DemoBattleRound = { id:string;roundNumber:number;game:string;serverSeed:string;serverSeedHash:string;clientSeed:string;nonce:number;createdAt:Date;ready:Set<string>;submissions:Map<string,string|null> };
export type DemoResolvedBattleRound = {roundNumber:number;game:string;resultText:string;resolvedAt:Date;serverSeed:string;serverSeedHash:string;clientSeed:string;nonce:number};
export type DemoCommitment = {id:string;requestId:string;userId:string;game:string;serverSeed:string;serverSeedHash:string;clientSeed:string;nonce:number;expiresAt:Date;consumedAt:Date|null};
export type DemoPlay = {id:string;requestId:string;commitmentId:string;userId:string;game:string;selection:string|null;outcome:string;points:number;createdAt:Date;fairness:{serverSeedHash:string;serverSeed:string;clientSeed:string;nonce:number;digest:string}};

type DemoState = {
  users:Map<string,DemoUser>; emailToId:Map<string,string>; profiles:Map<string,DemoProfile>;
  battles:Map<string,DemoBattle>; commitments:Map<string,DemoCommitment>;
  commitmentByRequest:Map<string,string>; plays:Map<string,DemoPlay>;
};
const root = globalThis as typeof globalThis & { __settaDemoState?:DemoState };
const state:DemoState = root.__settaDemoState ??= {
  users:new Map(), emailToId:new Map(), profiles:new Map(), battles:new Map(),
  commitments:new Map(), commitmentByRequest:new Map(), plays:new Map(),
};

export function createDemoUser(input:{name:string;email:string;passwordHash:string}) {
  const email=input.email.toLowerCase();
  if(state.emailToId.has(email)) return null;
  const id=randomUUID(), base=(email.split("@")[0]||"player").toLowerCase().replace(/[^a-z0-9_]/g,"").slice(0,14)||"player";
  const user:DemoUser={id,name:input.name,email,passwordHash:input.passwordHash,image:null};
  state.users.set(id,user);state.emailToId.set(email,id);
  const now=new Date();
  state.profiles.set(id,{userId:id,username:`${base}_${id.replaceAll("-","").slice(0,6)}`,displayName:input.name,bio:"",category:"Entertainment",location:null,isPublic:true,createdAt:now,updatedAt:now});
  return user;
}
export function findDemoUserByEmail(email:string) {
  const id=state.emailToId.get(email.toLowerCase());
  return id?state.users.get(id)??null:null;
}
export function getDemoUser(id:string) { return state.users.get(id)??null; }
export function getDemoProfile(id:string) { return state.profiles.get(id)??null; }
export function saveDemoProfile(id:string,input:Omit<DemoProfile,"userId"|"createdAt"|"updatedAt">) {
  const old=state.profiles.get(id);if(!old)return null;
  const duplicate=[...state.profiles.values()].some(p=>p.userId!==id&&p.username===input.username);
  if(duplicate)return null;
  const profile={...old,...input,updatedAt:new Date()};state.profiles.set(id,profile);return profile;
}
export function listDemoProfiles() { return [...state.profiles.values()].filter(p=>p.isPublic); }
export function createDemoBattle(input:{hostId:string;title:string;game:string;category:string;format:string;visibility:string;durationMinutes:number}) {
  const user=getDemoUser(input.hostId);if(!user)return null;
  const id=randomUUID(),inviteCode=randomBytes(5).toString("hex").toUpperCase(),now=new Date();
  const battle:DemoBattle={id,inviteCode,...input,status:"OPEN",createdAt:now,startsAt:null,endsAt:null,
    participants:[{userId:input.hostId,side:"A",joinedAt:now,lastSeenAt:now}],events:[],rounds:[],activeRound:null,resolvedRounds:[]};
  state.battles.set(inviteCode,battle);return battle;
}
export function listDemoBattles() {
  return [...state.battles.values()].filter(b=>b.status==="OPEN"&&b.visibility==="PUBLIC").sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime());
}
export function getDemoBattle(code:string) { return state.battles.get(code.toUpperCase())??null; }
export function joinDemoBattle(code:string,userId:string) {
  const battle=getDemoBattle(code);if(!battle||battle.status!=="OPEN")return {error:"This battle is unavailable.",status:404 as const};
  if(battle.hostId===userId)return {error:"You created this battle.",status:409 as const};
  const existing=battle.participants.find(p=>p.userId===userId);if(existing)return {battleId:battle.id,joined:true};
  const capacity=battle.format==="2 vs 2"?4:battle.format==="Open challenge"?20:2;
  if(battle.participants.length>=capacity)return {error:"This battle is full.",status:409 as const};
  const countA=battle.participants.filter(p=>p.side==="A").length,countB=battle.participants.length-countA;
  battle.participants.push({userId,side:battle.format==="1 vs 1"?"B":countA<=countB?"A":"B",joinedAt:new Date(),lastSeenAt:new Date()});
  return {battleId:battle.id,joined:true};
}
export function createDemoCommitment(input:{userId:string;game:string;requestId:string;clientSeed:string}) {
  const existingId=state.commitmentByRequest.get(input.requestId);
  if(existingId){const old=state.commitments.get(existingId);if(old&&old.userId===input.userId&&old.game===input.game&&!old.consumedAt&&old.expiresAt>Date.now())return old;return null;}
  const serverSeed=randomBytes(32).toString("hex");
  const item:DemoCommitment={id:randomUUID(),...input,serverSeed,serverSeedHash:createHash("sha256").update(serverSeed).digest("hex"),nonce:Date.now(),expiresAt:new Date(Date.now()+5*60_000),consumedAt:null};
  state.commitments.set(item.id,item);state.commitmentByRequest.set(input.requestId,item.id);return item;
}
export function getDemoCommitment(id:string,userId:string) { const item=state.commitments.get(id);return item&&item.userId===userId?item:null; }
export function consumeDemoCommitment(id:string) { const item=state.commitments.get(id);if(item)item.consumedAt=new Date(); }
export function createDemoPlay(play:DemoPlay) { state.plays.set(play.requestId,play);return play; }
export function getDemoPlay(requestId:string) { return state.plays.get(requestId)??null; }
export function listDemoPlays(userId:string) { return [...state.plays.values()].filter(p=>p.userId===userId).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()).slice(0,20); }
