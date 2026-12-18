import { randomBytes, randomUUID, createHash } from "node:crypto";
import { getGameSelections, resolveCommittedRound } from "@/lib/games/fairness";
import { isLaunchGameEnabled } from "@/lib/games/availability";

export const demoModeEnabled = process.env.NODE_ENV !== "production" && process.env.SETTA_DEMO_MODE === "true" && !process.env.DATABASE_URL;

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

type DemoDraft = {id:string;creatorId:string;title:string;body:string;status:string;createdAt:Date;updatedAt:Date};
type DemoAnnouncement = {id:string;creatorId:string;title:string;body:string;recipientCount:number;createdAt:Date};
type DemoPost = {id:string;authorId:string;body:string;createdAt:Date};
type DemoComment = {id:string;authorId:string;body:string;createdAt:Date};
type DemoState = {
  drafts:Map<string,DemoDraft[]>; announcements:Map<string,DemoAnnouncement[]>; posts:DemoPost[]; follows:Map<string,Set<string>>; reactions:Map<string,Set<string>>; comments:Map<string,DemoComment[]>;
  users:Map<string,DemoUser>; emailToId:Map<string,string>; profiles:Map<string,DemoProfile>;
  battles:Map<string,DemoBattle>; commitments:Map<string,DemoCommitment>;
  commitmentByRequest:Map<string,string>; plays:Map<string,DemoPlay>;
};
const root = globalThis as typeof globalThis & { __settaDemoState?:DemoState };
const state:DemoState = root.__settaDemoState ??= {
  drafts:new Map(), announcements:new Map(), posts:[], follows:new Map(), reactions:new Map(), comments:new Map(),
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
  if(!isLaunchGameEnabled(input.game))return null;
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
  if(existingId){const old=state.commitments.get(existingId);if(old&&old.userId===input.userId&&old.game===input.game&&!old.consumedAt&&old.expiresAt.getTime()>Date.now())return old;return null;}
  const serverSeed=randomBytes(32).toString("hex");
  const item:DemoCommitment={id:randomUUID(),...input,serverSeed,serverSeedHash:createHash("sha256").update(serverSeed).digest("hex"),nonce:Date.now(),expiresAt:new Date(Date.now()+5*60_000),consumedAt:null};
  state.commitments.set(item.id,item);state.commitmentByRequest.set(input.requestId,item.id);return item;
}
export function getDemoCommitment(id:string,userId:string) { const item=state.commitments.get(id);return item&&item.userId===userId?item:null; }
export function consumeDemoCommitment(id:string) { const item=state.commitments.get(id);if(item)item.consumedAt=new Date(); }
export function createDemoPlay(play:DemoPlay) { state.plays.set(play.requestId,play);return play; }
export function getDemoPlay(requestId:string) { return state.plays.get(requestId)??null; }
export function listDemoPlays(userId:string) { return [...state.plays.values()].filter(p=>p.userId===userId).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()).slice(0,20); }

export function getDemoBattleRoom(code:string,userId:string) {
  const battle=getDemoBattle(code);
  if(!battle)return {error:"Battle room not found.",status:404 as const};
  const mine=battle.participants.find(p=>p.userId===userId);
  if(!mine)return {error:"Only joined participants can view this room.",status:403 as const};
  if(battle.status==="LIVE"&&battle.startsAt&&Date.now()>=battle.startsAt.getTime()+battle.durationMinutes*60_000){
    battle.status="COMPLETED";battle.endsAt=new Date();battle.activeRound=null;
    battle.events.push({id:randomUUID(),userId:null,eventType:"SYSTEM",body:"The scheduled battle duration ended. The match is complete.",createdAt:new Date()});
  }
  if(battle.activeRound&&Date.now()-battle.activeRound.createdAt.getTime()>60_000){
    battle.events.push({id:randomUUID(),userId:null,eventType:"SYSTEM",body:"Round "+battle.activeRound.roundNumber+" expired because not every player submitted in time.",createdAt:new Date()});
    battle.activeRound=null;
  }
  const participants=battle.participants.map(p=>({side:p.side,joinedAt:p.joinedAt,displayName:getDemoProfile(p.userId)?.displayName??"Setta player",username:getDemoProfile(p.userId)?.isPublic?getDemoProfile(p.userId)?.username??null:null,isHost:p.userId===battle.hostId,presence:Date.now()-p.lastSeenAt.getTime()<45_000?"ONLINE" as const:"AWAY" as const}));
  const active=battle.activeRound;
  const activeRound=active?{id:active.id,roundNumber:active.roundNumber,game:active.game,status:"OPEN",submittedCount:active.submissions.size,readyCount:active.ready.size,participantCount:battle.participants.length,hasSubmitted:active.submissions.has(userId),hasReviewed:active.ready.has(userId),createdAt:active.createdAt,commitmentHash:active.serverSeedHash}:null;
  const latest=battle.resolvedRounds[battle.resolvedRounds.length-1]??null;
  const proof=(round:DemoResolvedBattleRound)=>({roundNumber:round.roundNumber,game:round.game,resultText:round.resultText,resolvedAt:round.resolvedAt,fairnessProof:{serverSeedHash:round.serverSeedHash,serverSeed:round.serverSeed,nonce:round.nonce,clientSeed:round.clientSeed,algorithm:"HMAC-SHA256",selection:null}});
  const rounds=battle.rounds.slice(-40).reverse().map(r=>({id:r.id,game:r.game,selection:r.selection,outcome:r.outcome,points:r.points,createdAt:r.createdAt,displayName:getDemoProfile(r.userId)?.displayName??"Setta player",username:getDemoProfile(r.userId)?.username??null}));
  const totalsByUser=new Map<string,number>();for(const r of battle.rounds)totalsByUser.set(r.userId,(totalsByUser.get(r.userId)??0)+r.points);
  const finalScores=battle.participants.map(p=>({username:getDemoProfile(p.userId)?.isPublic?getDemoProfile(p.userId)?.username??null:null,displayName:getDemoProfile(p.userId)?.displayName??"Setta player",side:p.side,points:totalsByUser.get(p.userId)??0}));
  const hasWinner=battle.status==="COMPLETED"&&finalScores.some(s=>s.points!==0);
  const topScore=Math.max(0,...finalScores.map(s=>s.points));
  const winners=finalScores.filter(s=>s.points===topScore&&topScore>0);
  return {battle:{id:battle.id,inviteCode:battle.inviteCode,title:battle.title,game:battle.game,format:battle.format,durationMinutes:battle.durationMinutes,status:battle.status,startsAt:battle.startsAt,endsAt:battle.endsAt},isHost:battle.hostId===userId,isParticipant:true,participants,events:battle.events.filter(e=>e.eventType!=="ROUND_READY").slice(-60).reverse().map(e=>({id:e.id,eventType:e.eventType,body:e.body,createdAt:e.createdAt,displayName:e.userId?getDemoProfile(e.userId)?.displayName??"Setta player":null})),scores:finalScores,rounds,activeRound,latestResolvedRound:latest?proof(latest):null,fairnessHistory:battle.resolvedRounds.slice(-40).reverse().map(proof),matchSummary:battle.status==="COMPLETED"?{winnerNames:winners.map(w=>w.displayName??"Setta player"),winningScore:topScore,isTie:winners.length>1,hasWinner,roundsPlayed:battle.resolvedRounds.length,endedAt:battle.endsAt}:null};
}
export function runDemoBattleAction(code:string,userId:string,action:{action:string;body?:string;game?:string;selection?:string;requestId?:string}) {
  const battle=getDemoBattle(code);if(!battle)return {error:"Battle room not found.",status:404 as const};
  if(!isLaunchGameEnabled(battle.game)&&["START","PREPARE_ROUND","PLAY_ROUND"].includes(action.action))return {error:"This battle uses a game that is not available in the current Setta release.",status:403 as const};
  const participant=battle.participants.find(p=>p.userId===userId);if(!participant)return {error:"Only joined participants can use this room.",status:403 as const};
  const now=new Date();
  if(battle.status==="LIVE"&&battle.startsAt&&Date.now()>=battle.startsAt.getTime()+battle.durationMinutes*60_000){battle.status="COMPLETED";battle.endsAt=now;battle.activeRound=null;return {error:"This battle has reached its time limit.",status:409 as const};}
  const event=(eventType:string,body:string,user:string|null=userId)=>battle.events.push({id:randomUUID(),userId:user,eventType,body,createdAt:now});
  if(action.action==="HEARTBEAT"){participant.lastSeenAt=now;return {ok:true};}
  if(action.action==="START"){
    if(battle.hostId!==userId)return {error:"Only the host can start this battle.",status:403 as const};
    if(battle.status!=="OPEN")return {error:"This battle is not open.",status:409 as const};
    const minimum=battle.format==="2 vs 2"?4:2;if(battle.participants.length<minimum)return {error:battle.format==="2 vs 2"?"A 2 vs 2 battle needs four participants before it can start.":"At least two participants are required to start.",status:409 as const};
    battle.status="LIVE";battle.startsAt=now;event("SYSTEM","The host started the battle.");return {ok:true};
  }
  if(action.action==="CANCEL"||action.action==="END"){
    if(battle.hostId!==userId)return {error:"Only the host can change this battle.",status:403 as const};
    if(action.action==="CANCEL"&&battle.status!=="OPEN")return {error:"Only an open battle can be cancelled.",status:409 as const};
    if(action.action==="END"&&battle.status!=="LIVE")return {error:"This battle is not live.",status:409 as const};
    battle.status=action.action==="CANCEL"?"CANCELLED":"COMPLETED";battle.endsAt=now;battle.activeRound=null;event("SYSTEM",action.action==="CANCEL"?"The host cancelled this battle before it started.":"The host ended the battle.");return {ok:true,cancelled:action.action==="CANCEL"};
  }
  if(action.action==="PREPARE_ROUND"){
    if(battle.status!=="LIVE")return {error:"Rounds can only be prepared while the battle is live.",status:409 as const};
    if(!battle.activeRound){const roundNumber=battle.resolvedRounds.length+1,serverSeed=randomBytes(32).toString("hex");battle.activeRound={id:randomUUID(),roundNumber,game:battle.game,serverSeed,serverSeedHash:createHash("sha256").update(serverSeed).digest("hex"),clientSeed:`${battle.id}:${roundNumber}`,nonce:roundNumber,createdAt:now,ready:new Set(),submissions:new Map()};}
    battle.activeRound.ready.add(userId);return {prepared:true,roundNumber:battle.activeRound.roundNumber,commitmentHash:battle.activeRound.serverSeedHash};
  }
  if(action.action==="PLAY_ROUND"){
    if(battle.status!=="LIVE")return {error:"Rounds can only be played while the battle is live.",status:409 as const};
    if(action.game!==battle.game)return {error:"That game does not match this battle.",status:400 as const};
    const round=battle.activeRound;if(!round)return {error:"Prepare the next round first.",status:409 as const};
    if(!round.ready.has(userId))return {error:"Review the round commitment before submitting your choice.",status:409 as const};
    if(round.ready.size<battle.participants.length)return {error:"Waiting for every player to review the fairness commitment before submissions open.",status:409 as const};
    const choices=getGameSelections(action.game as never);if(choices.length&&(!action.selection||!choices.includes(action.selection)))return {error:"Choose a valid option before playing this round.",status:400 as const};
    const selection=action.selection??(action.game==="Lucky Spin"?"SPIN":"PROMPT");
    if(round.submissions.has(userId))return {error:"Your selection for this round is already locked.",status:409 as const};
    round.submissions.set(userId,selection);
    if(round.submissions.size<battle.participants.length)return {waiting:true,roundNumber:round.roundNumber,submittedCount:round.submissions.size,participantCount:battle.participants.length};
    const firstSelection=[...round.submissions.values()][0];
    const first=resolveCommittedRound({game:action.game as never,selection:typeof firstSelection==="string"&&choices.includes(firstSelection)?firstSelection:undefined,serverSeed:round.serverSeed,clientSeed:round.clientSeed,nonce:round.nonce});
    let shared=first.outcome;
    if(action.game==="Even or Odd"){const m=first.outcome.match(/The number was (\d+) \((EVEN|ODD)\)/);if(m)shared=`The shared number is ${m[1]} (${m[2]}).`;}
    else if(action.game==="Coin Flip"){const m=first.outcome.match(/The coin landed on (HEADS|TAILS)\./);if(m)shared=`The coin landed on ${m[1]}.`;}
    else if(action.game==="High or Low"){const m=first.outcome.match(/The card was (\d+)\./);if(m)shared=`The card was ${m[1]}.${m[1]==="7"?" Seven is a push.":""}`;}
    else if(action.game==="Mystery Boxes"){const m=first.outcome.match(/The reward box was Box (\d+);/);if(m)shared=`The reward box was Box ${m[1]}.`;}
    else if(action.game==="Safe Tiles"){const m=first.outcome.match(/Tile (\d+) was/);if(m)shared=`The trap tile was ${m[1]}.`;}
    else if(action.game==="Target Dice"){const m=first.outcome.match(/The dice rolled ([1-6]) \+ ([1-6]) = (\d+)\./);if(m)shared=`The dice rolled ${m[1]} + ${m[2]} = ${m[3]}.`;}
    else if(action.game==="Hot Seat Draw"){const m=first.outcome.match(/Seat (\d+) is in the hot seat\./);if(m)shared=`Seat ${m[1]} is in the hot seat.`;}
    else if(action.game==="Color Drop"){const m=first.outcome.match(/The drop landed on (RED|BLUE|YELLOW|GREEN)\./);if(m)shared=`The drop landed on ${m[1]}.`;}
    for(const [playerId,playerSelection] of round.submissions){const result=resolveCommittedRound({game:action.game as never,selection:choices.includes(playerSelection??"")?playerSelection??undefined:undefined,serverSeed:round.serverSeed,clientSeed:round.clientSeed,nonce:round.nonce});battle.rounds.push({id:randomUUID(),roundNumber:round.roundNumber,game:action.game,selection:playerSelection,outcome:`Round ${round.roundNumber}: ${result.outcome}`,points:result.points,createdAt:now,userId:playerId});}
    battle.resolvedRounds.push({roundNumber:round.roundNumber,game:round.game,resultText:shared,resolvedAt:now,serverSeed:round.serverSeed,serverSeedHash:round.serverSeedHash,clientSeed:round.clientSeed,nonce:round.nonce});
    battle.activeRound=null;event("SYSTEM",`Round ${round.roundNumber} resolved: ${shared}`);
    const mine=battle.rounds.find(r=>r.roundNumber===round.roundNumber&&r.userId===userId);
    return {waiting:false,roundNumber:round.roundNumber,outcome:shared,round:mine};
  }
  if(action.action==="CHAT"||action.action==="REACTION"){
    if(battle.status!=="LIVE")return {error:"Chat and reactions are available while the battle is live.",status:409 as const};
    const recent=battle.events.filter(e=>e.userId===userId&&e.createdAt.getTime()>Date.now()-60_000).length;
    if(recent>=12)return {error:"Slow down for a moment before sending another update.",status:429 as const};
    event(action.action,action.body??"");return {ok:true};
  }
  return {error:"Unsupported battle action.",status:400 as const};
}


export function listDemoDrafts(userId:string){return state.drafts.get(userId)??[];}
export function saveDemoDraft(userId:string,input:{title:string;body:string},id?:string){
  const items=state.drafts.get(userId)??[],now=new Date();
  const existing=id?items.find(item=>item.id===id):null;
  if(id&&!existing)return null;
  const draft:DemoDraft=existing?{...existing,...input,updatedAt:now}:{id:randomUUID(),creatorId:userId,...input,status:"DRAFT",createdAt:now,updatedAt:now};
  state.drafts.set(userId,existing?items.map(item=>item.id===id?draft:item):[draft,...items]);return draft;
}
export function deleteDemoDraft(userId:string,id:string){const items=state.drafts.get(userId)??[],next=items.filter(item=>item.id!==id);state.drafts.set(userId,next);return next.length!==items.length;}
export function listDemoAnnouncements(userId:string){return state.announcements.get(userId)??[];}
export function createDemoAnnouncement(userId:string,input:{title:string;body:string}){
  const item:DemoAnnouncement={id:randomUUID(),creatorId:userId,...input,recipientCount:0,createdAt:new Date()};
  const items=state.announcements.get(userId)??[];state.announcements.set(userId,[item,...items]);return item;
}
export function listDemoPosts(){return [...state.posts].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()).filter(post=>getDemoProfile(post.authorId)?.isPublic).map(post=>({...post,profile:getDemoProfile(post.authorId)}));}
export function createDemoPost(authorId:string,body:string){const post:DemoPost={id:randomUUID(),authorId,body,createdAt:new Date()};state.posts.unshift(post);return post;}
export function deleteDemoPost(authorId:string,id:string){const index=state.posts.findIndex(post=>post.id===id&&post.authorId===authorId);if(index<0)return false;state.posts.splice(index,1);return true;}

export function getDemoProfileByUsername(username:string){return [...state.profiles.values()].find(profile=>profile.username===username.toLowerCase())??null;}
export function demoFollowerCount(creatorId:string){let total=0;for(const following of state.follows.values())if(following.has(creatorId))total++;return total;}
export function isDemoFollowing(followerId:string,creatorId:string){return state.follows.get(followerId)?.has(creatorId)??false;}
export function followDemoCreator(followerId:string,creatorId:string){if(followerId===creatorId)return false;const set=state.follows.get(followerId)??new Set<string>();set.add(creatorId);state.follows.set(followerId,set);return true;}
export function unfollowDemoCreator(followerId:string,creatorId:string){const set=state.follows.get(followerId);if(!set)return false;const changed=set.delete(creatorId);state.follows.set(followerId,set);return changed;}

export function getDemoPost(id:string){return state.posts.find(post=>post.id===id)??null;}
export function setDemoPostReaction(postId:string,userId:string,active:boolean){const set=state.reactions.get(postId)??new Set<string>();if(active)set.add(userId);else set.delete(userId);state.reactions.set(postId,set);return {isReacted:set.has(userId),reactionCount:set.size};}
export function getDemoPostReaction(postId:string,userId:string){const set=state.reactions.get(postId)??new Set<string>();return {isReacted:set.has(userId),reactionCount:set.size};}
export function listDemoComments(postId:string){return (state.comments.get(postId)??[]).sort((a,b)=>a.createdAt.getTime()-b.createdAt.getTime()).map(comment=>({...comment,displayName:getDemoProfile(comment.authorId)?.displayName??"Setta player"}));}
export function createDemoComment(postId:string,authorId:string,body:string){const comment:DemoComment={id:randomUUID(),authorId,body,createdAt:new Date()};const comments=state.comments.get(postId)??[];comments.push(comment);state.comments.set(postId,comments);return {...comment,displayName:getDemoProfile(authorId)?.displayName??"Setta player"};}

export function getDemoPlayById(id:string){return [...state.plays.values()].find(play=>play.id===id)??null;}
