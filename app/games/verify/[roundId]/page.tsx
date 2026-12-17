"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck, XCircle } from "lucide-react";

type Verification = {
  valid:boolean;
  checks:{seedHashValid:boolean;outcomeValid:boolean};
  proof:{roundId:string;game:string;serverSeedHash:string;serverSeed:string;clientSeed:string;nonce:number;digest:string;outcome:string;points:number};
};

export default function VerifyGameRoundPage({params}:{params:Promise<{roundId:string}>}){
  const {roundId}=use(params);
  const [data,setData]=useState<Verification|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    fetch("/api/games/verify/"+encodeURIComponent(roundId),{cache:"no-store"})
      .then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Verification could not be completed.");return payload})
      .then(payload=>{if(active)setData(payload)})
      .catch(reason=>{if(active)setError(reason instanceof Error?reason.message:"Verification could not be completed.")})
      .finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[roundId]);
  return <main className="verify-shell">
    <header className="verify-nav"><Link href="/" className="public-match-brand"><span>S</span> setta.</Link><Link href="/games" className="verify-back"><ArrowLeft size={14}/> Game room</Link></header>
    <section className="verify-main">
      <div className="verify-kicker"><ShieldCheck size={15}/> SETTA FAIRNESS CHECK</div>
      <h1>Verify this<br/><em>round.</em></h1>
      {loading?<p className="verify-state">Checking the seed commitment and reproduced result…</p>:error?<div className="verify-error"><XCircle size={20}/><strong>Proof unavailable</strong><p>{error}</p></div>:data?<div className={data.valid?"verify-result is-valid":"verify-result is-invalid"}>
        <div className="verify-result-head">{data.valid?<CheckCircle2 size={23}/>:<XCircle size={23}/>}<div><strong>{data.valid?"Round verified":"Verification failed"}</strong><small>{data.proof.game} · {data.proof.roundId}</small></div></div>
        <div className="verify-check"><span>Server seed matches published commitment</span>{data.checks.seedHashValid?<CheckCircle2 size={16}/>:<XCircle size={16}/>}</div>
        <div className="verify-check"><span>Reproduced outcome matches stored result</span>{data.checks.outcomeValid?<CheckCircle2 size={16}/>:<XCircle size={16}/>}</div>
        <div className="verify-outcome"><span>RECORDED OUTCOME</span><p>{data.proof.outcome}</p><strong>{data.proof.points} XP</strong></div>
        <dl className="verify-proof"><dt>Server seed hash</dt><dd>{data.proof.serverSeedHash}</dd><dt>Revealed server seed</dt><dd>{data.proof.serverSeed}</dd><dt>Client seed</dt><dd>{data.proof.clientSeed}</dd><dt>Nonce</dt><dd>{data.proof.nonce}</dd><dt>HMAC outcome digest</dt><dd>{data.proof.digest}</dd></dl>
      </div>:null}
      <p className="verify-footnote">The server seed hash is published before the round is resolved. After play, the revealed server seed and client seed reproduce the stored result using HMAC-SHA256.</p>
      <Link className="verify-return" href="/games">Return to games <ArrowLeft size={14}/></Link>
    </section>
  </main>;
}
