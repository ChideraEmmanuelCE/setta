"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowUpRight, CheckCircle2, CircleHelp, Clock3, Gamepad2, RotateCw, ShieldCheck, Sparkles, Trophy } from "lucide-react";

const gameOptions = [
  { name: "Even or Odd", category: "QUICK PICK", description: "Call the parity of a server-generated number between 1 and 100.", odds: "50% EVEN · 50% ODD", icon: "01" },
  { name: "Spin the Bottle", category: "SOCIAL GAME", description: "Get a random conversation prompt for your room or group.", odds: "1 OF 8 PROMPTS", icon: "02" },
  { name: "Lucky Spin", category: "WHEEL GAME", description: "Spin the Setta wheel and collect progression XP.", odds: "5 EQUAL SLICES · 20% EACH", icon: "03" },
] as const;

type GameName = typeof gameOptions[number]["name"];
type Commitment = { id:string; requestId:string; game:GameName; serverSeedHash:string; clientSeed:string; nonce:number };
type FairnessProof = { serverSeedHash:string; serverSeed:string; clientSeed:string; nonce:number; digest:string };
type Play = { id:string; game:string; selection:string|null; outcome:string; points:number; createdAt:string; commitmentId?:string|null; fairness:FairnessProof|null };

export default function GamesPage() {
  const { status } = useSession();
  const [selectedGame, setSelectedGame] = useState<GameName>("Even or Odd");
  const [history, setHistory] = useState<Play[]>([]);
  const [result, setResult] = useState<Play|null>(null);
  const [commitment, setCommitment] = useState<Commitment|null>(null);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    if (status !== "authenticated") { setHistoryLoading(false); return; }
    try {
      const response = await fetch("/api/games/play", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Game history could not be loaded.");
      setHistory(Array.isArray(payload.plays) ? payload.plays : []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Game history could not be loaded.");
    } finally {
      setHistoryLoading(false);
    }
  }, [status]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("game");
    const match = gameOptions.find(item => item.name === requested);
    if (match) setSelectedGame(match.name);
  }, []);

  useEffect(() => { void loadHistory(); }, [loadHistory]);

  const prepareRound = async () => {
    if (status !== "authenticated") { window.location.href = "/sign-in"; return; }
    setLoading(true); setError(""); setResult(null); setCommitment(null);
    try {
      const response = await fetch("/api/games/commit", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({game:selectedGame,requestId:crypto.randomUUID(),clientSeed:crypto.randomUUID()}),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "A fairness commitment could not be prepared.");
      setCommitment(payload.commitment);
    } catch(reason) {
      setError(reason instanceof Error ? reason.message : "A fairness commitment could not be prepared.");
    } finally { setLoading(false); }
  };

  const resolveRound = async (selection?: "EVEN"|"ODD") => {
    if (!commitment) return;
    setLoading(true); setError("");
    try {
      const body = { game:selectedGame, commitmentId:commitment.id, requestId:commitment.requestId, ...(selectedGame === "Even or Odd" ? {selection} : {}) };
      const response = await fetch("/api/games/play",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "This round could not be resolved.");
      setResult({...payload.play,fairness:payload.fairness||null});
      setCommitment(null);
      await loadHistory();
    } catch(reason) {
      setError(reason instanceof Error ? reason.message : "This round could not be resolved.");
    } finally { setLoading(false); }
  };

  const changeGame = (game:GameName) => {
    setSelectedGame(game); setCommitment(null); setResult(null); setError("");
  };
  const totalXp = history.reduce((sum,item)=>sum+item.points,0);

  return <main className="games-shell">
    <header className="games-nav"><Link href="/" className="public-match-brand"><span>S</span> setta.</Link><Link href="/" className="games-back"><ArrowLeft size={14}/> Home</Link></header>
    <section className="games-main">
      <div className="games-heading"><span>SETTA GAME ROOM</span><h1>Play a quick<br/><em>round.</em></h1><p>Three launch games. Every round is committed before play, then revealed for independent verification.</p></div>
      <div className="games-layout">
        <section className="game-play-panel">
          <div className="game-panel-kicker"><Gamepad2 size={14}/> CHOOSE YOUR GAME</div>
          <div className="game-tabs">{gameOptions.map(item=><button key={item.name} className={selectedGame===item.name?"is-selected":""} onClick={()=>changeGame(item.name)}><span>{item.icon}</span><b>{item.name}</b><small>{item.category}</small></button>)}</div>
          <div className="game-active">
            <div className="game-active-top"><span>{gameOptions.find(item=>item.name===selectedGame)?.category}</span><span><ShieldCheck size={13}/> COMMIT–REVEAL</span></div>
            <h2>{selectedGame}</h2><p>{gameOptions.find(item=>item.name===selectedGame)?.description}</p><div className="game-odds"><span>ROUND PROBABILITY</span><strong>{gameOptions.find(item=>item.name===selectedGame)?.odds}</strong></div>
            {status==="authenticated" ? <>
              {!commitment&&!result&&<button className="game-play-button" onClick={()=>void prepareRound()} disabled={loading}>{loading?"Preparing secure round…":"Prepare round"} <ShieldCheck size={16}/></button>}
              {commitment&&<div className="fairness-commitment"><span>SERVER SEED HASH · COMMITTED BEFORE PLAY</span><code>{commitment.serverSeedHash}</code><p>Your round is now committed. The outcome will be derived from this hidden server seed and your client seed.</p>{selectedGame==="Even or Odd"?<div className="game-choice-grid"><button onClick={()=>void resolveRound("EVEN")} disabled={loading}><strong>EVEN</strong><small>Pick an even number</small></button><button onClick={()=>void resolveRound("ODD")} disabled={loading}><strong>ODD</strong><small>Pick an odd number</small></button></div>:<button className="game-play-button" onClick={()=>void resolveRound()} disabled={loading}>{loading?"Resolving committed round…":selectedGame==="Lucky Spin"?"Spin the wheel":"Reveal your prompt"} <RotateCw size={16}/></button>}</div>}
              {result&&<div className="game-result"><div className="game-result-head"><CheckCircle2 size={17}/> ROUND COMPLETE <span>+{result.points} XP</span></div><p>{result.outcome}</p>{result.fairness&&<details className="fairness-reveal"><summary>Reveal fairness proof</summary><dl><dt>Server seed</dt><dd>{result.fairness.serverSeed}</dd><dt>Client seed</dt><dd>{result.fairness.clientSeed}</dd><dt>Nonce</dt><dd>{result.fairness.nonce}</dd><dt>Outcome digest</dt><dd>{result.fairness.digest}</dd></dl></details>}<Link className="game-verify-link" href={"/games/verify/"+result.id} target="_blank">Verify this round <ArrowUpRight size={13}/></Link><button className="game-again" onClick={()=>{setResult(null);void prepareRound()}} disabled={loading}>Prepare another round <RotateCw size={14}/></button></div>}
            </> : status==="loading"?<div className="game-auth-note">Checking your account…</div>:<div className="game-auth-note"><p>Sign in to play and save your results.</p><Link href="/sign-in">Sign in to play <ArrowUpRight size={14}/></Link></div>}
            {loading&&<div className="game-loading-line"><i/></div>}
            {error&&<p className="game-error" role="alert">{error}</p>}
          </div>
          <div className="game-integrity-note"><CircleHelp size={15}/><span>Setta publishes a SHA-256 server-seed commitment before each round and reveals the seed after resolution. You can independently verify the seed and deterministic outcome. XP is progression-only; no wallet tokens are charged.</span></div>
        </section>
        <aside className="game-history-panel">
          <div className="game-history-head"><div><span>YOUR PROGRESS</span><h2>Recent rounds</h2></div><Trophy size={18}/></div>
          <div className="game-xp-total"><span>TOTAL XP EARNED IN HISTORY</span><strong>{totalXp.toLocaleString()} <small>XP</small></strong></div>
          {historyLoading?<div className="game-history-empty">Loading your rounds…</div>:history.length?<div className="game-history-list">{history.slice(0,10).map(item=><article key={item.id}><div><strong>{item.game}</strong><small><Clock3 size={11}/>{new Date(item.createdAt).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</small></div><div className="game-history-actions"><b className={item.points>0?"has-xp":""}>{item.points>0?"+":""}{item.points} XP</b>{item.commitmentId&&<Link href={"/games/verify/"+item.id}>Verify</Link>}</div></article>)}</div>:<div className="game-history-empty"><Sparkles size={20}/><strong>Your first round starts here.</strong><p>Complete a game to see your activity and XP record.</p></div>}
        </aside>
      </div>
    </section>
    <footer className="games-footer"><Link href="/"><ArrowLeft size={13}/> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
