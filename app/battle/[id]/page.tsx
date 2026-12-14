"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CheckCircle2, Copy, ShieldCheck, Swords, Users } from "lucide-react";
import { useState } from "react";

export default function BattleInvitePage({ params }: { params: Promise<{ id: string }> }) {
  // Next.js 15 route params are asynchronous.
  const [copied, setCopied] = useState(false);
  const [id, setId] = useState("");
  useState(() => {
    params.then(({ id: inviteId }) => setId(inviteId));
  });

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
          <h1>Your next<br /><em>showdown</em> starts here.</h1>
          <p className="invite-description">A Setta creator has shared a battle invitation with you. Open the workspace to explore the community and prepare to join.</p>
          <div className="invite-detail">
            <div><small>INVITATION CODE</small><strong>{id || "Loading…"}</strong></div>
            <button onClick={copyLink} aria-label="Copy invitation link"><Copy size={16} /> {copied ? "Copied" : "Copy link"}</button>
          </div>
          <div className="invite-facts">
            <span><Users size={15} /> Creator versus creator</span>
            <span><ShieldCheck size={15} /> Setta demo environment</span>
          </div>
          <Link href="/" className="invite-cta">Open Setta <ArrowUpRight size={17} /></Link>
          <p className="invite-note"><CheckCircle2 size={13} /> This is a shareable invitation preview. Joining and live match synchronization will be enabled when the backend is connected.</p>
        </div>
      </section>
      <footer className="invite-footer"><Link href="/"><ArrowLeft size={14} /> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
    </main>
  );
}
