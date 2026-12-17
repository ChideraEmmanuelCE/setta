"use client";

import { type FormEvent, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { ArrowLeft, Check, CircleDot, Clock3, Flame, Heart, MessageCircle, Send, Share2, ShieldCheck, Swords, Users, Zap } from "lucide-react";

type RoomEvent = { id:string; eventType:string; body:string; createdAt:string; displayName:string|null };
type RoomRound = { id:string; game:string; selection:string|null; outcome:string; points:number; createdAt:string; displayName?:string|null; username?:string|null };
type RoomScore = { username:string|null; displayName:string|null; side:string; points:number };
type ActiveRound = { id:string; roundNumber:number; game:string; status:string; submittedCount:number; readyCount:number; participantCount:number; hasSubmitted:boolean; hasReviewed:boolean; createdAt:string; commitmentHash:string|null };
type ResolvedRound = { roundNumber:number; game:string; resultText:string|null; resolvedAt:string|null; fairnessProof:{serverSeedHash:string;serverSeed:string;nonce:number;clientSeed:string;algorithm:string;selection:string|null}|null };
type MatchSummary = { winnerNames:string[]; winningScore:number; isTie:boolean; hasWinner:boolean; roundsPlayed:number; endedAt:string|null };
const battleGameChoices:Record<string,{value:string;label:string}[]> = {
  "Even or Odd":[{value:"EVEN",label:"EVEN"},{value:"ODD",label:"ODD"}],
  "Coin Flip":[{value:"HEADS",label:"HEADS"},{value:"TAILS",label:"TAILS"}],
  "High or Low":[{value:"LOW",label:"LOW"},{value:"HIGH",label:"HIGH"}],
  "Mystery Boxes":[1,2,3,4,5].map(n=>({value:`BOX_${n}`,label:`BOX ${n}`})),
  "Safe Tiles":[1,2,3,4,5,6,7,8,9].map(n=>({value:`TILE_${n}`,label:`TILE ${n}`})),
  "Target Dice":[2,3,4,5,6,7,8,9,10,11,12].map(n=>({value:`DICE_${n}`,label:String(n)})),
  "Hot Seat Draw":[1,2,3,4,5,6,7,8].map(n=>({value:`SEAT_${n}`,label:`SEAT ${n}`})),
  "Color Drop":["RED","BLUE","YELLOW","GREEN"].map(value=>({value,label:value})),
};

type RoomData = {
  battle:{id:string;inviteCode:string;title:string;game:string;format:string;durationMinutes:number;status:string;startsAt:string|null;endsAt:string|null};
  isHost:boolean;
  isParticipant:boolean;
  participants:{side:string;joinedAt:string;displayName:string|null;username:string|null;isHost:boolean;presence:"ONLINE"|"AWAY"}[];
  events:RoomEvent[];
  scores:RoomScore[];
  rounds:RoomRound[];
  activeRound:ActiveRound|null;
  latestResolvedRound:ResolvedRound|null;
  fairnessHistory:ResolvedRound[];
  matchSummary:MatchSummary|null;
};

export default function BattleRoomPage({ params }: { params:Promise<{id:string}> }) {
  const { id } = use(params);
  const { data:session, status:authStatus } = useSession();
  const [room,setRoom] = useState<RoomData|null>(null);
  const [message,setMessage] = useState("");
  const [notice,setNotice] = useState("");
  const [sending,setSending] = useState(false);
  const [loading,setLoading] = useState(true);
  const [clockNow,setClockNow] = useState(0);
  const [gameChoice,setGameChoice] = useState("EVEN");
  const [gamePlaying,setGamePlaying] = useState(false);
  const [gameResult,setGameResult] = useState<RoomRound|null>(null);
  const [connectionState,setConnectionState] = useState<"CONNECTING"|"CONNECTED"|"RECONNECTING"|"OFFLINE">("CONNECTING");
  const [proofStatuses,setProofStatuses] = useState<Record<number,"checking"|"verified"|"invalid">>({});
  const pollInFlight = useRef(false);
  useEffect(()=>{setProofStatuses({});},[room?.latestResolvedRound?.roundNumber]);
  useEffect(()=>{if(room?.battle.game){const choices=battleGameChoices[room.battle.game]??[];setGameChoice(choices[0]?.value??"");}},[room?.battle.game]);
  const isHost = !!session?.user?.id && !!room?.isHost;
  const isParticipant = !!session?.user?.id && !!room?.isParticipant;
  const live = room?.battle.status === "LIVE";

  const refresh = useCallback(async (silent=false) => {
    if (pollInFlight.current) return false;
    pollInFlight.current = true;
    try {
      const response = await fetch(`/api/battles/${encodeURIComponent(id)}/room`,{cache:"no-store"});
      const payload = await response.json();
      if (!response.ok) {
        setConnectionState("RECONNECTING");
        if(!silent)setNotice(payload.error||"Unable to load this room.");
        return false;
      }
      setRoom(payload);
      setConnectionState("CONNECTED");
      return true;
    } catch {
      setConnectionState(typeof navigator !== "undefined" && !navigator.onLine ? "OFFLINE" : "RECONNECTING");
      if(!silent)setNotice("The room service is unavailable. Reconnecting…");
      return false;
    } finally {
      pollInFlight.current = false;
      setLoading(false);
    }
  },[id]);

  useEffect(()=>{
    let active=true;
    let timer: number|undefined;
    let failures=0;
    const poll=async()=>{
      if(!active)return;
      if(document.visibilityState!=="visible"||!navigator.onLine){
        if(!navigator.onLine)setConnectionState("OFFLINE");
        timer=window.setTimeout(poll,5000);
        return;
      }
      const ok=await refresh(true);
      failures=ok?0:Math.min(failures+1,4);
      if(active)timer=window.setTimeout(poll,ok?3000:Math.min(30000,3000*(2**failures)));
    };
    const wake=()=>{
      if(document.visibilityState==="visible"&&navigator.onLine){
        if(timer!==undefined)window.clearTimeout(timer);
        void poll();
      }
    };
    const goOffline=()=>setConnectionState("OFFLINE");
    void poll();
    window.addEventListener("online",wake);
    window.addEventListener("offline",goOffline);
    document.addEventListener("visibilitychange",wake);
    return ()=>{
      active=false;
      if(timer!==undefined)window.clearTimeout(timer);
      window.removeEventListener("online",wake);
      window.removeEventListener("offline",goOffline);
      document.removeEventListener("visibilitychange",wake);
    };
  },[refresh]);
  useEffect(()=>{setClockNow(Date.now());const timer=window.setInterval(()=>setClockNow(Date.now()),1000);return ()=>window.clearInterval(timer)},[]);
  useEffect(()=>{
    if(!isParticipant || (room?.battle.status !== "OPEN" && room?.battle.status !== "LIVE"))return;
    const heartbeat=()=>{
      if(document.visibilityState==="visible"&&navigator.onLine){
        void fetch(`/api/battles/${encodeURIComponent(id)}/room`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"HEARTBEAT"})}).catch(()=>{});
      }
    };
    heartbeat();
    const timer=window.setInterval(heartbeat,15000);
    document.addEventListener("visibilitychange",heartbeat);
    window.addEventListener("online",heartbeat);
    return ()=>{
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",heartbeat);
      window.removeEventListener("online",heartbeat);
    };
  },[id,isParticipant,room?.battle.status]);

  const act = async (action:string,body?:string) => {
    setSending(true);setNotice("");
    try {
      const response=await fetch(`/api/battles/${encodeURIComponent(id)}/room`,{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(body===undefined?{action}:{action,body})
      });
      const payload=await response.json();
      if(!response.ok){setNotice(payload.error||"That action could not be completed.");return;}
      if(action==="CHAT")setMessage("");
      await refresh(true);
    } catch { setNotice("The room service is unavailable. Try again."); }
    finally { setSending(false); }
  };

  const sendMessage=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();if(message.trim())void act("CHAT",message.trim());};
  const prepareBattleRound=async()=>{
    if(!room||!live||!isParticipant||gamePlaying||room.activeRound?.hasReviewed)return;
    setGamePlaying(true);setNotice("");
    try{
      const response=await fetch(`/api/battles/${encodeURIComponent(id)}/room`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"PREPARE_ROUND"})});
      const payload=await response.json();
      if(!response.ok){setNotice(payload.error||"Could not prepare the next round.");return;}
      setNotice(`Round ${payload.roundNumber} is prepared. Review its fairness commitment before submitting.`);
      await refresh(true);
    }catch{setNotice("The game service is unavailable. Try again.");}
    finally{setGamePlaying(false);}
  };
  const playBattleRound=async()=>{if(!room||!live||!isParticipant||gamePlaying||!room.activeRound||!room.activeRound.hasReviewed||room.activeRound.readyCount<room.activeRound.participantCount)return;const choices=battleGameChoices[room.battle.game]??[];const choice=choices.length?(choices.some(item=>item.value===gameChoice)?gameChoice:choices[0].value):undefined;if(choices.length&&!choice){setNotice("Choose your option before submitting.");return;}setGamePlaying(true);setNotice("");setGameResult(null);try{const response=await fetch(`/api/battles/${encodeURIComponent(id)}/room`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"PLAY_ROUND",game:room.battle.game,...(choice?{selection:choice}:{}),requestId:crypto.randomUUID()})});const payload=await response.json();if(!response.ok){setNotice(payload.error||"Could not record this round.");return}if(payload.waiting){setNotice(payload.alreadySubmitted?"Your submission is saved. Waiting for the other players.":"You are in. Waiting for the other players to join the round.");}else if(payload.replayed&&payload.cancelled){setNotice("That round expired before everyone submitted. No points were awarded.");}else if(payload.replayed){setNotice("Your previous submission was already recorded. "+(payload.outcome||("The shared result was "+payload.resultNumber+".")));}else if(payload.round){setGameResult(payload.round);setNotice("Round "+payload.roundNumber+" resolved. The result is now on the scoreboard.");}await refresh(true)}catch{setNotice("The game service is unavailable. Try again.")}finally{setGamePlaying(false)}};
  const startedAt=room?.battle.startsAt?new Date(room.battle.startsAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):"Not started";
  const remainingSeconds=room?.battle.startsAt&&clockNow?Math.max(0,Math.ceil((new Date(room.battle.startsAt).getTime()+room.battle.durationMinutes*60_000-clockNow)/1000)):null;
  const remainingTime=remainingSeconds===null?"--:--":`${String(Math.floor(remainingSeconds/60)).padStart(2,"0")}:${String(remainingSeconds%60).padStart(2,"0")}`;
  const verifyFairnessProof = async (latest:ResolvedRound) => {
    const proof=latest.fairnessProof;
    if(!proof||!globalThis.crypto?.subtle){setProofStatuses(current=>({...current,[latest.roundNumber]:"invalid"}));return;}
    setProofStatuses(current=>({...current,[latest.roundNumber]:"checking"}));
    try{
      const encoder=new TextEncoder(),seedBytes=encoder.encode(proof.serverSeed);
      const hashBuffer=await crypto.subtle.digest("SHA-256",seedBytes);
      const hash=Array.from(new Uint8Array(hashBuffer),byte=>byte.toString(16).padStart(2,"0")).join("");
      if(hash!==proof.serverSeedHash)throw new Error("Seed commitment mismatch");
      const ranges:Record<string,number>={"Even or Odd":100,"Lucky Spin":5,"Spin the Bottle":8,"Coin Flip":2,"High or Low":13,"Mystery Boxes":5,"Safe Tiles":9,"Target Dice":36,"Hot Seat Draw":8,"Color Drop":4};
      const range=ranges[latest.game]??0;if(!range)throw new Error("Unknown game");
      const key=await crypto.subtle.importKey("raw",seedBytes,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
      const space=2**32,limit=space-(space%range);let index=-1;
      for(let counter=0;counter<128;counter++){
        const digest=new Uint8Array(await crypto.subtle.sign("HMAC",key,encoder.encode(`${proof.clientSeed}:${proof.nonce}:${latest.game}:${counter}`)));
        const value=digest[0]*0x1000000+digest[1]*0x10000+digest[2]*0x100+digest[3];
        if(value<limit){index=value%range;break;}
      }
      if(index<0)throw new Error("Unable to derive result");
      const selection=proof.selection;
      let expected="";
      if(latest.game==="Even or Odd"){
        const number=index+1;expected=`The shared number is ${number} (${number%2===0?"EVEN":"ODD"}).`;
      }else if(latest.game==="Lucky Spin"){
        expected=`The wheel landed on: ${["No points this time","5 experience points","10 experience points","15 experience points","25 experience points"][index]}.`;
      }else if(latest.game==="Spin the Bottle"){
        expected=["Give someone in the room a genuine compliment.","Name a song that matches your mood right now.","Tell the group about a small win from this week.","Describe your dream weekend in ten seconds.","Share one skill you wish you could master instantly.","Give your best sports commentator introduction.","Name a film you think everyone should watch.","Tell a short story about an unexpected good moment."][index];
      }else if(latest.game==="Coin Flip"){
        const landed=index===0?"HEADS":"TAILS",correct=selection===landed;
        expected=`The coin landed on ${landed}. ${correct?"Correct call — 10 experience points.":"Not this flip."}`;
      }else if(latest.game==="High or Low"){
        const value=index+1,actual=value>=8?"HIGH":value<=6?"LOW":"PUSH",correct=actual===selection;
        expected=`The card was ${value}. ${actual==="PUSH"?"Seven is a push.":correct?"Correct prediction — 15 experience points.":"Not this time."}`;
      }else if(latest.game==="Mystery Boxes"){
        const chosen=Number((selection||"").slice(4)),won=chosen===index+1;
        expected=`You opened Box ${chosen}. The reward box was Box ${index+1}; ${won?"you found it!":"not this one."}`;
      }else if(latest.game==="Safe Tiles"){
        const chosen=Number((selection||"").slice(5)),safe=chosen!==index+1;
        expected=`Tile ${chosen} was ${safe?"safe":"the trap tile"}.`;
      }else if(latest.game==="Target Dice"){
        const first=Math.floor(index/6)+1,second=index%6+1,total=first+second,target=Number((selection||"").slice(5));
        const points=total===target?25:Math.abs(total-target)===1?5:0;
        expected=`The dice rolled ${first} + ${second} = ${total}. ${points===25?"Exact hit!":points===5?"One away — close!":"Target missed."}`;
      }else if(latest.game==="Hot Seat Draw"){
        const prompts=["Tell the room about a moment that made you proud.","Give a 15-second pitch for your favourite hobby.","Name one goal you want to complete this month.","Share the best advice someone has given you.","Describe your perfect day in three sentences.","Give the room a quick motivational message.","Name a challenge you overcame recently.","Tell a funny, harmless story about yourself."];
        const chosen=Number((selection||"").slice(5)),picked=chosen===index+1;
        expected=`Seat ${index+1} is in the hot seat. ${picked?prompts[index]:"You picked a different seat."}`;
      }else{
        const landed=["RED","BLUE","YELLOW","GREEN"][index],correct=selection===landed;
        expected=`The drop landed on ${landed}. ${correct?"Perfect match — 20 experience points.":"Colour missed."}`;
      }
      if(latest.resultText!==expected)throw new Error("Outcome does not match committed seed");
      setProofStatuses(current=>({...current,[latest.roundNumber]:"verified"}));
    }catch{setProofStatuses(current=>({...current,[latest.roundNumber]:"invalid"}));}
  };

  const latestEvents=useMemo(()=>room?.events??[],[room?.events]);

  if(authStatus==="unauthenticated") return <main className="battle-room-shell"><div className="battle-room-gate"><span className="battle-room-mark">S</span><p className="battle-room-kicker">SETTA BATTLE ROOM</p><h1>Sign in to enter the room.</h1><p>Battle chat and controls are available to joined participants only.</p><Link href="/sign-in" className="battle-room-primary">Sign in to continue</Link></div></main>;

  return <main className="battle-room-shell">
    <header className="battle-room-nav">
      <Link href="/workspace" className="battle-room-brand"><span className="battle-room-mark">S</span> Setta</Link>
      <span className="battle-room-nav-label">BATTLE ROOM / {id}</span>
      <span className={`battle-room-connection ${connectionState.toLowerCase()}`}><i/>{connectionState==="CONNECTED"?"CONNECTED":connectionState==="CONNECTING"?"CONNECTING":connectionState==="OFFLINE"?"OFFLINE":"RECONNECTING"}</span>
      <Link href={`/battle/${id}`} className="battle-room-back"><ArrowLeft size={14}/> Invitation</Link>
    </header>
    {loading&&!room?<div className="battle-room-loading">Connecting to battle room…</div>:!room?<div className="battle-room-gate"><h1>Room unavailable</h1><p>{notice||"This battle could not be found."}</p><Link href="/workspace" className="battle-room-primary">Return to Setta</Link></div>:<>
      <section className="battle-room-heading">
        <div><p className="battle-room-kicker"><span/> LIVE MATCH ENVIRONMENT</p><h1>{room.battle.title}</h1><p>{room.battle.game} <i/> {room.battle.format} <i/> {room.battle.durationMinutes} minutes</p></div>
        <div className={`battle-room-status ${live?"is-live":room.battle.status==="COMPLETED"?"is-complete":""}`}><span/>{room.battle.status}</div>
      </section>
      <div className="battle-room-grid">
        <section className="battle-room-main">
          <div className="battle-room-stage">
            <div className="battle-room-stage-top"><span><Swords size={14}/> MATCH FLOOR</span><span><ShieldCheck size={13}/> SERVER-RECORDED ROOM</span></div>
            <div className="battle-room-versus">
              <div className="battle-room-side"><div className="battle-room-avatar">{(room.participants[0]?.displayName||"H").slice(0,1).toUpperCase()}</div><b>{room.participants[0]?.displayName||"Host"}</b><small>HOST</small></div>
              <div className="battle-room-vs">VS</div>
              <div className="battle-room-side"><div className="battle-room-avatar opponent">{(room.participants[1]?.displayName||"").slice(0,1).toUpperCase()||"?"}</div><b>{room.participants[1]?.displayName||"Waiting for player"}</b><small>CHALLENGER</small></div>
            </div>
            <div className="battle-room-stage-state"><CircleDot size={14}/>{live?"The match is live. Stay in the room for updates.":room.battle.status==="COMPLETED"?"This match has ended.":room.battle.status==="CANCELLED"?"The host cancelled this battle before it started.":"The room is open and waiting for the host to start."}</div>
            <div className="battle-room-stage-footer"><span><Users size={13}/>{room.participants.length} participants</span><span><Clock3 size={13}/>{live?`Time left: ${remainingTime}`:`Started: ${startedAt}`}</span></div>
          </div>
          {room.latestResolvedRound&&<section className="battle-room-round-result battle-room-shared-result" aria-live="polite"><div><span className="battle-room-kicker">LATEST SHARED RESULT · ROUND {room.latestResolvedRound.roundNumber}</span><b>{room.latestResolvedRound.resultText||"Round completed."}</b><small>{room.latestResolvedRound.resolvedAt?new Date(room.latestResolvedRound.resolvedAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):"Just completed"}</small>{room.latestResolvedRound.fairnessProof&&<details className="battle-room-proof"><summary>Verify fairness</summary><div><span>SHA-256 commitment</span><code>{room.latestResolvedRound.fairnessProof.serverSeedHash}</code><span>Revealed server seed</span><code>{room.latestResolvedRound.fairnessProof.serverSeed}</code><span>Client seed</span><code>{room.latestResolvedRound.fairnessProof.clientSeed}</code><span>Nonce</span><code>{room.latestResolvedRound.fairnessProof.nonce}</code><span>Algorithm</span><code>{room.latestResolvedRound.fairnessProof.algorithm}</code><button type="button" className="battle-room-proof-check" onClick={()=>room.latestResolvedRound&&void verifyFairnessProof(room.latestResolvedRound)} disabled={proofStatuses[room.latestResolvedRound.roundNumber]==="checking"}>{proofStatuses[room.latestResolvedRound.roundNumber]==="checking"?"Checking…":proofStatuses[room.latestResolvedRound.roundNumber]==="verified"?"Verified":proofStatuses[room.latestResolvedRound.roundNumber]==="invalid"?"Verification failed":"Verify result"}</button>{proofStatuses[room.latestResolvedRound.roundNumber]==="verified"&&<small className="battle-room-proof-valid">Seed and outcome independently verified in this browser.</small>}{proofStatuses[room.latestResolvedRound.roundNumber]==="invalid"&&<small className="battle-room-proof-invalid">The commitment or derived outcome did not match.</small>}</div></details>}</div><strong>ROOM RESULT</strong></section>}
          <section className="battle-room-game"><div className="battle-room-section-head"><h2>Play this round</h2><span>{room.battle.game}</span></div><p>{room.battle.game==="Spin the Bottle"?"Everyone joins the same social prompt.":room.battle.game==="Lucky Spin"?"Everyone joins the same wheel spin.":"Choose your move. The committed outcome is revealed after every participant submits."}</p>{(battleGameChoices[room.battle.game]??[]).length>0?<div className="battle-room-game-choice battle-room-game-choice-many">{battleGameChoices[room.battle.game].map(item=><button key={item.value} className={gameChoice===item.value?"selected":""} onClick={()=>setGameChoice(item.value)} disabled={!live||!isParticipant||gamePlaying}>{item.label}</button>)}</div>:<div className="battle-room-game-note">{room.battle.game==="Lucky Spin"?"One server-selected wheel result is shared by every participant.":"One friendly prompt is revealed to the entire room after every participant submits."}</div>}<button className="battle-room-primary battle-room-play" onClick={()=>void (room.activeRound?(room.activeRound.hasReviewed?playBattleRound():prepareBattleRound()):prepareBattleRound())} disabled={!live||!isParticipant||gamePlaying||!!room.activeRound?.hasSubmitted||!!room.activeRound?.hasReviewed&&room.activeRound.readyCount<room.activeRound.participantCount}>{gamePlaying?(room.activeRound?"Submitting…":"Preparing…"):room.activeRound?.hasSubmitted?"Submission saved":!room.activeRound?"Prepare round":!room.activeRound.hasReviewed?"Review commitment":room.activeRound.readyCount<room.activeRound.participantCount?"Waiting for players":room.battle.game==="Lucky Spin"?"Join spin":room.battle.game==="Spin the Bottle"?"Join prompt":"Submit pick"}</button>{room.activeRound&&<div className="battle-room-round-wait"><div><b>ROUND {room.activeRound.roundNumber} IN PROGRESS</b><span>{room.activeRound.submittedCount} OF {room.activeRound.participantCount} SUBMITTED · {room.activeRound.readyCount} REVIEWED COMMITMENT</span></div><div className="battle-room-round-progress"><i style={{width:`${Math.min(100,room.activeRound.submittedCount/Math.max(1,room.activeRound.participantCount)*100)}%`}}/></div><p>{room.activeRound.hasSubmitted?"Your submission is locked. Waiting for the remaining players.":(battleGameChoices[room.battle.game]??[]).length?"Choose your option and submit it. The round expires after 60 seconds if anyone is missing.":"Submit when you are ready. The shared result appears once everyone has joined the round."}</p>{room.activeRound.commitmentHash&&<div className="battle-room-active-commitment"><span>ROUND COMMITMENT · SHA-256</span><code>{room.activeRound.commitmentHash}</code></div>}</div>}{gameResult&&<div className="battle-room-round-result"><b>{gameResult.outcome}</b><strong>+{gameResult.points} PTS</strong></div>}</section>
          {room.matchSummary&&<section className="battle-room-match-summary" aria-live="polite"><div className="battle-room-match-summary-top"><span className="battle-room-kicker">MATCH COMPLETE</span><span>{room.matchSummary.roundsPlayed} ROUNDS PLAYED</span></div><h2>{!room.matchSummary.hasWinner?"No winner this match":room.matchSummary.isTie?"Match tied":room.matchSummary.winnerNames.length===1?room.matchSummary.winnerNames[0]+" wins":"Shared victory"}</h2><p>{!room.matchSummary.hasWinner?"No points were recorded before the match ended.":room.matchSummary.isTie?room.matchSummary.winnerNames.join(" and ")+" finished level on points.":room.matchSummary.winnerNames.join(", ")+" finished top of the scoreboard."}</p><div className="battle-room-match-summary-score"><strong>{room.matchSummary.winningScore}</strong><span>FINAL POINTS</span></div><small>{room.matchSummary.endedAt?"Ended "+new Date(room.matchSummary.endedAt).toLocaleString():"Match ended"}</small><div className="battle-room-summary-actions"><Link href={`/match/${encodeURIComponent(id)}`} className="battle-room-share-result">Share final result <Share2 size={14}/></Link></div></section>}
          <section className="battle-room-scoreboard"><div className="battle-room-section-head"><h2>Live scoreboard</h2><span>SERVER VERIFIED</span></div>{room.scores.map((score,index)=><div className="battle-room-score-row" key={score.username||index}><span>{score.username?<Link href={`/creator/${encodeURIComponent(score.username)}`} className="battle-room-profile-link">{score.displayName||"Setta player"}</Link>:score.displayName||"Setta player"}<small>{room.battle.format==="Open challenge"?"PLAYER":`SIDE ${score.side}`}</small></span><b>{score.points} <small>PTS</small></b></div>)}</section>
          {room.fairnessHistory.length>0&&<section className="battle-room-rounds battle-room-fairness-history"><div className="battle-room-section-head"><h2>Fairness history</h2><span>{room.fairnessHistory.length} PROOFS</span></div>{room.fairnessHistory.map((item)=><details className="battle-room-proof" key={item.roundNumber}><summary>Round {item.roundNumber} · {item.game} {item.fairnessProof?"· Proof available":"· Proof unavailable"}</summary>{item.fairnessProof?<div><span>Outcome</span><code>{item.resultText||"Round completed"}</code><span>SHA-256 commitment</span><code>{item.fairnessProof.serverSeedHash}</code><span>Revealed server seed</span><code>{item.fairnessProof.serverSeed}</code><span>Client seed</span><code>{item.fairnessProof.clientSeed}</code><span>Nonce</span><code>{item.fairnessProof.nonce}</code><span>Algorithm</span><code>{item.fairnessProof.algorithm}</code><button type="button" className="battle-room-proof-check" onClick={()=>void verifyFairnessProof(item)} disabled={proofStatuses[item.roundNumber]==="checking"}>{proofStatuses[item.roundNumber]==="checking"?"Checking…":proofStatuses[item.roundNumber]==="verified"?"Verified":proofStatuses[item.roundNumber]==="invalid"?"Verification failed":"Verify result"}</button>{proofStatuses[item.roundNumber]==="verified"&&<small className="battle-room-proof-valid">Seed and outcome independently verified in this browser.</small>}{proofStatuses[item.roundNumber]==="invalid"&&<small className="battle-room-proof-invalid">The commitment or derived outcome did not match.</small>}</div>:<div><span>Outcome</span><code>{item.resultText||"Round completed"}</code><small>This round does not contain a complete reveal proof.</small></div>}</details>)}</section>}
          <section className="battle-room-rounds"><div className="battle-room-section-head"><h2>Recent rounds</h2><span>{room.rounds.length} RECORDED</span></div>{room.rounds.length===0?<p className="battle-room-rounds-empty">Completed rounds will appear here.</p>:room.rounds.slice(-8).reverse().map(round=><div className="battle-room-round-row" key={round.id}><span><b>{round.username?<Link href={`/creator/${encodeURIComponent(round.username)}`} className="battle-room-profile-link">{round.displayName||"Setta player"}</Link>:round.displayName||"Setta player"}</b><small>{round.game}</small></span><p>{round.outcome}</p><strong>{round.points>0?"+"+round.points:"0"} PTS</strong></div>)}</section>
          <div className="battle-room-controls">
            <div><p className="battle-room-kicker">MATCH CONTROL</p><h2>{isHost?"Manage this battle":"Battle controls"}</h2><p>{isHost?"Start the match when everyone is ready, or end it when the session is complete.":"The host controls the match lifecycle."}</p></div>
            {isHost&&<div className="battle-room-control-actions">
              {room.battle.status==="OPEN"&&<button className="battle-room-primary" onClick={()=>void act("START")} disabled={sending||room.participants.length<(room.battle.format==="2 vs 2"?4:2)}>{sending?"Please wait":"Start battle"}</button>}
              {room.battle.status==="OPEN"&&<button className="battle-room-danger" onClick={()=>void act("CANCEL")} disabled={sending}>{sending?"Please wait":"Cancel battle"}</button>}
              {live&&<button className="battle-room-danger" onClick={()=>void act("END")} disabled={sending}>{sending?"Please wait":"End battle"}</button>}
              {room.battle.status==="OPEN"&&room.participants.length<(room.battle.format==="2 vs 2"?4:2)&&<small>{room.battle.format==="2 vs 2"?"Four participants are needed to start a 2 vs 2 battle.":"At least two participants are needed."}</small>}
            </div>}
          </div>
          <div className="battle-room-participants"><div className="battle-room-section-head"><h2>Participants</h2><span>{room.participants.length} joined</span></div>{room.participants.map((p)=><div className="battle-room-person" key={p.username||p.joinedAt}><span className="battle-room-person-avatar">{(p.displayName||"S").slice(0,1).toUpperCase()}</span><span><b>{p.username?<Link href={`/creator/${encodeURIComponent(p.username)}`} className="battle-room-profile-link">{p.displayName||"Setta player"}</Link>:p.displayName||"Setta player"}</b><small>{p.username?`@${p.username}`:"Setta player"}</small></span><em className="battle-room-role"><i className={`battle-room-presence ${p.presence==="ONLINE"?"online":""}`}/>{p.presence==="ONLINE"?"ONLINE":"AWAY"} · {p.isHost?"HOST":"PLAYER"}</em></div>)}</div>
        </section>
        <aside className="battle-room-chat">
          <div className="battle-room-chat-head"><span><MessageCircle size={16}/> Room activity</span><small>REFRESHES LIVE</small></div>
          <div className="battle-room-feed">
            {latestEvents.length===0?<div className="battle-room-empty">Room updates will appear here when the match begins.</div>:latestEvents.map(event=><div className={`battle-room-event ${event.eventType==="SYSTEM"?"system":""}`} key={event.id}>
              {event.eventType==="SYSTEM"?<p>{event.body}</p>:<><div><b>{event.displayName||"Setta player"}</b><time>{new Date(event.createdAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</time></div>{event.eventType==="REACTION"?<p className="battle-room-reaction">{event.body==="CLAP"?"Clapped":event.body==="FIRE"?"Fire reaction":event.body==="HEART"?"Heart reaction":"Good game"}</p>:<p>{event.body}</p>}</>}
            </div>)}
          </div>
          <div className="battle-room-reactions"><button onClick={()=>void act("REACTION","CLAP")} disabled={!live||!isParticipant||sending} aria-label="Clap"><Check size={15}/></button><button onClick={()=>void act("REACTION","FIRE")} disabled={!live||!isParticipant||sending} aria-label="Fire"><Flame size={15}/></button><button onClick={()=>void act("REACTION","HEART")} disabled={!live||!isParticipant||sending} aria-label="Heart"><Heart size={15}/></button><button onClick={()=>void act("REACTION","GG")} disabled={!live||!isParticipant||sending} aria-label="Good game"><Zap size={15}/></button></div>
          <form className="battle-room-composer" onSubmit={sendMessage}><input value={message} onChange={e=>setMessage(e.target.value)} placeholder={live?"Send a message…":"Chat opens when the match is live"} maxLength={240} disabled={!live||!isParticipant||sending}/><button type="submit" disabled={!live||!isParticipant||sending||!message.trim()} aria-label="Send message"><Send size={16}/></button></form>
          {notice&&<p className="battle-room-notice">{notice}</p>}
          <p className="battle-room-chat-note">Be respectful. Messages are limited to 12 per minute per participant.</p>
        </aside>
      </div>
      <p className="battle-room-disclaimer">Battle rounds and scores are generated and persisted on the server. Room updates currently use polling; streaming video and WebSocket delivery are not enabled.</p>
    </>}
  </main>;
}
