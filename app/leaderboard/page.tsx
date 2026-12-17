"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Crown, Medal, Trophy, UserRound, Users } from "lucide-react";

type Leader = { username:string; displayName:string; category:string; location:string|null; image:string|null; followerCount:number; rank:number };

export default function LeaderboardPage(){
  const [leaders,setLeaders]=useState<Leader[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    fetch("/api/leaderboard",{cache:"no-store"})
      .then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Leaderboard unavailable.");return payload})
      .then(payload=>{if(active)setLeaders(Array.isArray(payload.leaderboard)?payload.leaderboard:[])})
      .catch(reason=>{if(active)setError(reason instanceof Error?reason.message:"Leaderboard unavailable.")})
      .finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[]);
  return <main className="leaderboard-shell">
    <header className="leaderboard-nav"><Link href="/" className="public-match-brand"><span>S</span> setta.</Link><Link href="/" className="leaderboard-back"><ArrowLeft size={14}/> Home</Link></header>
    <section className="leaderboard-main">
      <div className="leaderboard-heading"><span>SETTA COMMUNITY RANKINGS</span><h1>People who<br/><em>set the pace.</em></h1><p>Discover public creators ranked by their community following. Rankings update from Setta account activity.</p></div>
      <div className="leaderboard-list-head"><div><Trophy size={16}/><strong>Creator leaderboard</strong></div><span>RANKED BY FOLLOWERS</span></div>
      {loading?<div className="leaderboard-empty">Loading the leaderboard…</div>:error?<div className="leaderboard-empty">{error}</div>:leaders.length?<div className="leaderboard-list">{leaders.map(person=><article className="leaderboard-row" key={person.username}>
        <span className={"leaderboard-rank "+(person.rank<=3?"top-rank":"")}>{person.rank===1?<Crown size={17}/>:person.rank===2?<Medal size={17}/>:person.rank===3?<Medal size={17}/>:String(person.rank).padStart(2,"0")}</span>
        <span className="leaderboard-avatar">{person.image?<img src={person.image} alt={person.displayName+" profile photo"}/>:<UserRound size={22}/>}</span>
        <span className="leaderboard-person"><strong>{person.displayName}</strong><small>@{person.username} · {person.category}{person.location?" · "+person.location:""}</small></span>
        <span className="leaderboard-followers"><b>{person.followerCount.toLocaleString()}</b><small>FOLLOWERS</small></span>
        <Link href={"/creator/"+encodeURIComponent(person.username)} aria-label={"View "+person.displayName+"'s profile"}><ArrowUpRight size={17}/></Link>
      </article>)}</div>:<div className="leaderboard-empty"><Users size={22}/><strong>No public creators yet</strong><p>Public profiles will appear here as the Setta community grows.</p><Link href="/studio">Create your profile <ArrowUpRight size={14}/></Link></div>}
      <p className="leaderboard-note">This is a community-following ranking, not a ranking of paid support, cash earnings or game outcomes.</p>
    </section>
    <footer className="leaderboard-footer"><Link href="/"><ArrowLeft size={13}/> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>
}
