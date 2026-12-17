"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowUpRight, CheckCircle2, CircleHelp, Clock3, Gamepad2, RotateCw, ShieldCheck, Sparkles, Trophy } from "lucide-react";

const gameOptions = [
  { name: "Even or Odd", category: "QUICK PICK", description: "Call the parity of a server-generated number between 1 and 100.", icon: "01" },
  { name: "Spin the Bottle", category: "SOCIAL GAME", description: "Get a random conversation prompt for your room or group.", icon: "02" },
  { name: "Lucky Spin", category: "WHEEL GAME", description: "Spin the Setta wheel and collect progression XP.", icon: "03" },
] as const;

type GameName = typeof gameOptions[number]["name"];
type Play = { id: string; game: string; selection: string | null; outcome: string; points: number; createdAt: string };

export default function GamesPage() {
  const { status } = useSession();
  const [selectedGame, setSelectedGame] = useState<GameName>("Even or Odd");
  const [history, setHistory] = useState<Play[]>([]);
  const [result, setResult] = useState<Play | null>(null);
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

  const play = async (selection?: "EVEN" | "ODD") => {
    if (status !== "authenticated") { window.location.href = "/sign-in"; return; }
    setLoading(true); setError(""); setResult(null);
    try {
      const body = { game: selectedGame, requestId: crypto.randomUUID(), ...(selectedGame === "Even or Odd" ? { selection } : {}) };
      const response = await fetch("/api/games/play", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "This round could not be completed.");
      setResult(payload.play);
      await loadHistory();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This round could not be completed.");
    } finally {
      setLoading(false);
    }
  };

  const totalXp = history.reduce((sum, item) => sum + item.points, 0);

  return <main className="games-shell">
    <header className="games-nav"><Link href="/" className="public-match-brand"><span>S</span> setta.</Link><Link href="/" className="games-back"><ArrowLeft size={14}/> Home</Link></header>
    <section className="games-main">
      <div className="games-heading"><span>SETTA GAME ROOM</span><h1>Play a quick<br/><em>round.</em></h1><p>Three launch games. Fast rounds. Your results are saved to your Setta progression record.</p></div>
      <div className="games-layout">
        <section className="game-play-panel">
          <div className="game-panel-kicker"><Gamepad2 size={14}/> CHOOSE YOUR GAME</div>
          <div className="game-tabs">{gameOptions.map(item => <button key={item.name} className={selectedGame === item.name ? "is-selected" : ""} onClick={() => { setSelectedGame(item.name); setResult(null); setError(""); }}><span>{item.icon}</span><b>{item.name}</b><small>{item.category}</small></button>)}</div>
          <div className="game-active">
            <div className="game-active-top"><span>{gameOptions.find(item => item.name === selectedGame)?.category}</span><span><ShieldCheck size={13}/> SERVER-RESOLVED</span></div>
            <h2>{selectedGame}</h2>
            <p>{gameOptions.find(item => item.name === selectedGame)?.description}</p>
            {status === "authenticated" ? <>
              {selectedGame === "Even or Odd" ? <div className="game-choice-grid"><button onClick={() => void play("EVEN")} disabled={loading}><strong>EVEN</strong><small>Pick an even number</small></button><button onClick={() => void play("ODD")} disabled={loading}><strong>ODD</strong><small>Pick an odd number</small></button></div> : <button className="game-play-button" onClick={() => void play()} disabled={loading}>{loading ? "Resolving round…" : selectedGame === "Lucky Spin" ? "Spin the wheel" : "Get a random prompt"} <RotateCw size={16}/></button>}
            </> : status === "loading" ? <div className="game-auth-note">Checking your account…</div> : <div className="game-auth-note"><p>Sign in to play and save your results.</p><Link href="/sign-in">Sign in to play <ArrowUpRight size={14}/></Link></div>}
            {loading && <div className="game-loading-line"><i/></div>}
            {error && <p className="game-error" role="alert">{error}</p>}
            {result && <div className="game-result"><div className="game-result-head"><CheckCircle2 size={17}/> ROUND COMPLETE <span>+{result.points} XP</span></div><p>{result.outcome}</p><button onClick={() => void play(selectedGame === "Even or Odd" ? (result.selection === "EVEN" ? "ODD" : "EVEN") : undefined)} disabled={loading}>Play another round <RotateCw size={14}/></button></div>}
          </div>
          <div className="game-integrity-note"><CircleHelp size={15}/><span>Outcomes are generated on the server using cryptographically secure randomness. XP is progression-only and has no cash value. No wallet tokens are charged in this release.</span></div>
        </section>
        <aside className="game-history-panel">
          <div className="game-history-head"><div><span>YOUR PROGRESS</span><h2>Recent rounds</h2></div><Trophy size={18}/></div>
          <div className="game-xp-total"><span>TOTAL XP EARNED IN HISTORY</span><strong>{totalXp.toLocaleString()} <small>XP</small></strong></div>
          {historyLoading ? <div className="game-history-empty">Loading your rounds…</div> : history.length ? <div className="game-history-list">{history.slice(0,10).map(item => <article key={item.id}><div><strong>{item.game}</strong><small><Clock3 size={11}/>{new Date(item.createdAt).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</small></div><b className={item.points > 0 ? "has-xp" : ""}>{item.points > 0 ? "+" : ""}{item.points} XP</b></article>)}</div> : <div className="game-history-empty"><Sparkles size={20}/><strong>Your first round starts here.</strong><p>Complete a game to see your activity and XP record.</p></div>}
        </aside>
      </div>
    </section>
    <footer className="games-footer"><Link href="/"><ArrowLeft size={13}/> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
