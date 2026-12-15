"use client";

import { use, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Copy, ShieldCheck, Swords, Users } from "lucide-react";

export default function BattleInvitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [copied, setCopied] = useState(false);
  const { status: authStatus } = useSession();
  const [battle, setBattle] = useState<{title:string;game:string;format:string;status:string;durationMinutes:number;participantCount:number;capacity:number}|null>(null);
  const [joining, setJoining] = useState(false);
  const [joinMessage, setJoinMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/battles/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(payload => { if (active && payload?.battle) setBattle(payload.battle); })
      .catch(() => {});
    return () => { active = false; };
  }, [id]);

  const joinBattle = async () => {
    if (authStatus !== "authenticated") { window.location.href = "/sign-in"; return; }
    setJoining(true); setJoinMessage("");
    try {
      const response = await fetch(`/api/battles/${encodeURIComponent(id)}`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) { setJoinMessage(payload.error || "Unable to join this battle."); return; }
      setJoinMessage("You joined the battle. Live match activity is not active yet.");
      const refreshed = await fetch(`/api/battles/${encodeURIComponent(id)}`, { cache: "no-store" });
      const latest = await refreshed.json();
      if (refreshed.ok && latest.battle) setBattle(latest.battle);
    } catch { setJoinMessage("The battle service is unavailable. Try again."); }
    finally { setJoining(false); }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="invite-page">
      <header className="invite-nav">
        <Link href="/" className="invite-brand"><span className="invite-mark">S</span> setta<span>.</span></Link>
        <span className="invite-preview">INVITATION PREVIEW</span>
      </header>
      <section className="invite-main">
        <div className="invite-orbit invite-orbit-a" />
        <div className="invite-orbit invite-orbit-b" />
        <div className="invite-content">
          <div className="invite-icon"><Swords size={25} /></div>
          <div className="invite-kicker"><span /> YOU'VE BEEN CHALLENGED</div>
          <h1>{battle ? <>{battle.title}<br/><em>is calling.</em></> : <>Your next<br /><em>showdown</em> starts here.</>}</h1>
          <p className="invite-description">{battle ? `${battle.game} · ${battle.format} · ${battle.durationMinutes} minutes. Join this open creator challenge from your Setta account.` : "A Setta creator has shared a battle invitation with you. Open the workspace to explore the community and prepare to join."}</p>
          <div className="invite-detail">
            <div><small>INVITATION CODE</small><strong>{id}</strong></div>
            <button onClick={copyLink} aria-label="Copy invitation link"><Copy size={16} /> {copied ? "Copied" : "Copy link"}</button>
          </div>
          <div className="invite-facts">
            <span><Users size={15} /> Creator versus creator</span>
            <span><ShieldCheck size={15} /> {battle ? `Battle status: ${battle.status}` : "Setta invitation preview"}</span>
            {battle && <span><Users size={15} /> {battle.participantCount} / {battle.capacity} players joined</span>}
          </div>
          {battle ? <button className="invite-cta" onClick={joinBattle} disabled={joining || battle.status !== "OPEN" || battle.participantCount >= battle.capacity}>{joining ? "Joining..." : battle.status !== "OPEN" ? "Battle unavailable" : battle.participantCount >= battle.capacity ? "Battle full" : authStatus === "authenticated" ? "Join battle" : "Sign in to join"} <ArrowUpRight size={17}/></button> : <Link href="/workspace" className="invite-cta">Open Setta <ArrowUpRight size={17} /></Link>}
          {joinMessage && <p className="invite-note">{joinMessage}</p>}
          {!battle && <p className="invite-note">This link is a preview or the invitation has not been saved to the server.</p>}
          <p className="invite-note"><CheckCircle2 size={13} /> Joining is recorded on the server. Live match synchronization is still under development.</p>
        </div>
      </section>
      <footer className="invite-footer"><Link href="/"><ArrowLeft size={14} /> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
    </main>
  );
}
