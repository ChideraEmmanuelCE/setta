"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck, XCircle } from "lucide-react";

type Proof = {roundId:string;game:string;selection:string|null;serverSeedHash:string;serverSeed:string;clientSeed:string;nonce:number;digest:string;outcome:string;points:number};
type Verification = {valid:boolean;checks:{seedHashValid:boolean;outcomeValid:boolean};proof:Proof};

function toHex(bytes:Uint8Array){return Array.from(bytes).map(value=>value.toString(16).padStart(2,"0")).join("");}

async function verifyInBrowser(proof:Proof){
  const encoder=new TextEncoder();
  const seedDigest=toHex(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(proof.serverSeed))));
  if(seedDigest!==proof.serverSeedHash)return false;
  const key=await crypto.subtle.importKey("raw",encoder.encode(proof.serverSeed),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const range=proof.game==="Even or Odd"?100:proof.game==="Lucky Spin"?5:proof.game==="Spin the Bottle"?8:0;
  if(!range)return false;
  const space=2**32,limit=space-(space%range);
  let selectedIndex=-1,acceptedDigest="";
  for(let counter=0;counter<128;counter++){
    const message=`${proof.clientSeed}:${proof.nonce}:${proof.game}:${counter}`;
    const signature=await crypto.subtle.sign("HMAC",key,encoder.encode(message));
    const digest=toHex(new Uint8Array(signature));
    const value=Number.parseInt(digest.slice(0,8),16);
    if(value<limit){selectedIndex=value%range;acceptedDigest=digest;break;}
  }
  if(selectedIndex<0||acceptedDigest!==proof.digest)return false;

  let expectedOutcome="",expectedPoints=0;
  if(proof.game==="Even or Odd"){
    const number=selectedIndex+1;
    const actual=number%2===0?"EVEN":"ODD";
    const correct=actual===proof.selection;
    expectedOutcome=`The number was ${number} (${actual}). ${correct?"Correct call — 10 experience points.":"Not this round — try again."}`;
    expectedPoints=correct?10:0;
  }else if(proof.game==="Lucky Spin"){
    const wheel=[{label:"No points this time",points:0},{label:"5 experience points",points:5},{label:"10 experience points",points:10},{label:"15 experience points",points:15},{label:"25 experience points",points:25}];
    const prize=wheel[selectedIndex];
    expectedOutcome=`The wheel landed on: ${prize.label}.`;
    expectedPoints=prize.points;
  }else{
    const prompts=[
      "Give someone in the room a genuine compliment.",
      "Name a song that matches your mood right now.",
      "Tell the group about a small win from this week.",
      "Describe your dream weekend in ten seconds.",
      "Share one skill you wish you could master instantly.",
      "Give your best sports commentator introduction.",
      "Name a film you think everyone should watch.",
      "Tell a short story about an unexpected good moment.",
    ];
    expectedOutcome=prompts[selectedIndex];
  }
  return expectedOutcome===proof.outcome&&expectedPoints===proof.points;
}

export default function VerifyGameRoundPage({params}:{params:Promise<{roundId:string}>}){
  const {roundId}=use(params);
  const [data,setData]=useState<Verification|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const [browserVerified,setBrowserVerified]=useState<boolean|null>(null);
  useEffect(()=>{
    let active=true;
    fetch("/api/games/verify/"+encodeURIComponent(roundId),{cache:"no-store"})
      .then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Verification could not be completed.");return payload})
      .then(async payload=>{
        if(!active)return;
        setData(payload);
        try{const valid=await verifyInBrowser(payload.proof);if(active)setBrowserVerified(valid)}
        catch{if(active)setBrowserVerified(false)}
      })
      .catch(reason=>{if(active)setError(reason instanceof Error?reason.message:"Verification could not be completed.")})
      .finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[roundId]);
  const valid=!!data?.valid&&browserVerified===true;
  return <main className="verify-shell">
    <header className="verify-nav"><Link href="/" className="public-match-brand"><span>S</span> setta.</Link><Link href="/games" className="verify-back"><ArrowLeft size={14}/> Game room</Link></header>
    <section className="verify-main">
      <div className="verify-kicker"><ShieldCheck size={15}/> SETTA FAIRNESS CHECK</div>
      <h1>Verify this<br/><em>round.</em></h1>
      {loading?<p className="verify-state">Recomputing the commitment and outcome in your browser…</p>:error?<div className="verify-error"><XCircle size={20}/><strong>Proof unavailable</strong><p>{error}</p></div>:data?<div className={valid?"verify-result is-valid":"verify-result is-invalid"}>
        <div className="verify-result-head">{valid?<CheckCircle2 size={23}/>:<XCircle size={23}/>}<div><strong>{valid?"Round independently verified":"Verification failed"}</strong><small>{data.proof.game} · {data.proof.roundId}</small></div></div>
        <div className="verify-check"><span>Server seed matches published commitment</span>{data.checks.seedHashValid?<CheckCircle2 size={16}/>:<XCircle size={16}/>}</div>
        <div className="verify-check"><span>Stored outcome matches server recomputation</span>{data.checks.outcomeValid?<CheckCircle2 size={16}/>:<XCircle size={16}/>}</div>
        <div className="verify-check"><span>Outcome independently reproduced in this browser</span>{browserVerified===true?<CheckCircle2 size={16}/>:<XCircle size={16}/>}</div>
        <div className="verify-outcome"><span>RECORDED OUTCOME</span><p>{data.proof.outcome}</p><strong>{data.proof.points} XP</strong></div>
        <dl className="verify-proof"><dt>Server seed hash</dt><dd>{data.proof.serverSeedHash}</dd><dt>Revealed server seed</dt><dd>{data.proof.serverSeed}</dd><dt>Client seed</dt><dd>{data.proof.clientSeed}</dd><dt>Nonce</dt><dd>{data.proof.nonce}</dd><dt>HMAC outcome digest</dt><dd>{data.proof.digest}</dd></dl>
      </div>:null}
      <p className="verify-footnote">This page verifies the SHA-256 commitment and independently reproduces the HMAC-SHA256 outcome in your browser using the revealed server seed, client seed and nonce.</p>
      <Link className="verify-return" href="/games">Return to games <ArrowLeft size={14}/></Link>
    </section>
  </main>;
}
