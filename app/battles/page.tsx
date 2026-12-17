"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock3, Plus, RefreshCw, Swords, Users } from "lucide-react";

type Battle = {
  id: string;
  inviteCode: string;
  title: string;
  game: string;
  category: string;
  format: string;
  status: string;
  createdAt: string;
  hostName: string;
  participantCount: number;
  capacity: number;
};

const games = ["Even or Odd", "Spin the Bottle", "Lucky Spin", "Coin Flip", "High or Low", "Mystery Boxes", "Safe Tiles", "Target Dice", "Hot Seat Draw", "Color Drop"];
const formats = ["1 vs 1", "2 vs 2", "Open challenge"];
const categories = ["Creator challenge", "Sports", "Gaming", "Music", "Lifestyle", "Trivia"];

export default function BattlesPage() {
  const { status } = useSession();
  const [battles, setBattles] = useState<Battle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [game, setGame] = useState(games[0]);
  const [category, setCategory] = useState("Creator challenge");
  const [format, setFormat] = useState(formats[0]);
  const [visibility, setVisibility] = useState<"PUBLIC" | "INVITE_ONLY">("PUBLIC");
  const [durationMinutes, setDurationMinutes] = useState(5);

  const loadBattles = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    try {
      const response = await fetch("/api/battles", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Open battles could not be loaded.");
      setBattles(Array.isArray(payload.battles) ? payload.battles : []);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Open battles could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadBattles(); }, [loadBattles]);

  const createBattle = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status !== "authenticated") { window.location.href = "/sign-in"; return; }
    setCreating(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/battles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, game, category, format, visibility, durationMinutes }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Your battle could not be created.");
      window.location.href = "/battle/" + encodeURIComponent(payload.battle.inviteCode);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your battle could not be created.");
    } finally {
      setCreating(false);
    }
  };

  return <main className="battles-shell">
    <header className="battles-nav"><Link href="/" className="public-match-brand"><span>S</span> Setta</Link><Link href="/" className="battles-back"><ArrowLeft size={14}/> Home</Link></header>
    <section className="battles-main">
      <div className="battles-heading"><span>SETTA BATTLE ARENA</span><h1>Make it a<br/><em>head-to-head.</em></h1><p>Create a challenge, invite an opponent or join an open room. Every round contributes to your Setta progression record.</p></div>
      <div className="battles-layout">
        <section className="battle-create-panel">
          <div className="battle-panel-kicker"><Plus size={14}/> CREATE A CHALLENGE</div>
          <h2>Set up your battle</h2>
          <p>Choose a launch game, select your format and set the round duration.</p>
          {status === "authenticated" ? <form onSubmit={createBattle}>
            <label>Challenge title<input value={title} onChange={event => setTitle(event.target.value)} minLength={3} maxLength={72} required placeholder="e.g. Friday night showdown"/></label>
            <label>Category<select value={category} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
            <label>Game<select value={game} onChange={event => setGame(event.target.value)}>{games.map(item => <option key={item}>{item}</option>)}</select></label>
            <label>Battle format<select value={format} onChange={event => setFormat(event.target.value)}>{formats.map(item => <option key={item}>{item}</option>)}</select></label>
            <label>Visibility<select value={visibility} onChange={event => setVisibility(event.target.value as "PUBLIC" | "INVITE_ONLY")}><option value="PUBLIC">Public · listed in discovery</option><option value="INVITE_ONLY">Invite only · link access</option></select></label>
            <label>Duration<select value={durationMinutes} onChange={event => setDurationMinutes(Number(event.target.value))}>{[3,5,10,15].map(value => <option value={value} key={value}>{value} minutes</option>)}</select></label>
            <button className="battle-submit" type="submit" disabled={creating}>{creating ? "Creating challenge…" : "Create battle"} <ArrowUpRight size={16}/></button>
          </form> : status === "loading" ? <div className="battle-auth-note">Checking your Setta account…</div> : <div className="battle-auth-note"><p>Sign in to host a challenge and invite other players.</p><Link href="/sign-in">Sign in to create a battle <ArrowUpRight size={14}/></Link></div>}
          {error && <p className="battle-error" role="alert">{error}</p>}
          {notice && <p className="battle-notice">{notice}</p>}
          <div className="battle-rules"><Swords size={15}/><span>Setta launch battles currently award non-cash XP only. Token support and cash settlement are not enabled.</span></div>
        </section>
        <section className="battle-open-panel">
          <div className="battle-open-head"><div><span>COMMUNITY ROOMS</span><h2>Open challenges</h2></div><button onClick={() => void loadBattles(true)} disabled={refreshing} aria-label="Refresh open battles"><RefreshCw size={15}/></button></div>
          {loading ? <div className="battle-list-empty">Loading community challenges…</div> : battles.length ? <div className="battle-list">{battles.map(battle => <article className="battle-list-card" key={battle.inviteCode}>
            <div className="battle-list-status"><span><i/> OPEN</span><small>{battle.format}</small></div>
            <h3>{battle.title}</h3><p>{battle.category} · {battle.game} · hosted by {battle.hostName}</p>
            <div className="battle-list-meta"><span><Users size={13}/>{battle.participantCount} / {battle.capacity} players</span><span><Clock3 size={13}/>{new Date(battle.createdAt).toLocaleDateString(undefined,{day:"numeric",month:"short"})}</span></div>
            <Link href={"/battle/"+encodeURIComponent(battle.inviteCode)}>View challenge <ArrowRight size={14}/></Link>
          </article>)}</div> : <div className="battle-list-empty"><Swords size={22}/><strong>No open challenges yet</strong><p>Create the first room and share its invitation link with your opponent.</p></div>}
          <div className="battle-open-foot">Only public rooms appear in discovery. Invite-only rooms are accessible through their private invitation links.</div>
        </section>
      </div>
    </section>
    <footer className="battles-footer"><Link href="/"><ArrowLeft size={13}/> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
