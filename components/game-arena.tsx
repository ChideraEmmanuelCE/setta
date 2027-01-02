"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Coins, Trophy } from "lucide-react";

const games = [
  { id: "orbit-quest", name: "Orbit Quest", type: "Tap the orbit", cost: 250, accent: "blue", goal: "Tap the moving target as many times as you can in 15 seconds." },
  { id: "gold-rush", name: "Gold Rush", type: "Gold collection", cost: 250, accent: "gold", goal: "Collect as many gold pieces as you can before time runs out." },
  { id: "starfall", name: "Starfall", type: "Star catcher", cost: 250, accent: "violet", goal: "Catch falling stars by tapping the catch button." },
  { id: "royal-clash", name: "Royal Clash", type: "Quick duel", cost: 250, accent: "red", goal: "Choose a champion, then see how your choice fares against the arena." },
  { id: "turbo-spin", name: "Turbo Spin", type: "Spin challenge", cost: 250, accent: "cyan", goal: "Build your streak by stopping the spinner in the target zone." },
  { id: "champions", name: "Champions", type: "Penalty shootout", cost: 250, accent: "green", goal: "Take five shots and beat the keeper." },
  { id: "fire-temple", name: "Fire Temple", type: "Memory trial", cost: 250, accent: "orange", goal: "Repeat the sequence of temple symbols in the correct order." },
  { id: "neon-arcade", name: "Neon Arcade", type: "Reaction test", cost: 250, accent: "pink", goal: "Test your reflexes and hit the lit button before it changes." },
] as const;

const gameImages: Record<string, string> = {
  "orbit-quest": "https://images.unsplash.com/photo-1777047023436-35b85bc0412f?auto=format&fit=crop&w=1600&q=85",
  "gold-rush": "https://images.unsplash.com/photo-1737815914093-becb6c9ac064?auto=format&fit=crop&w=1600&q=85",
  "starfall": "https://images.unsplash.com/photo-1565067458639-68f719e01b76?auto=format&fit=crop&w=1600&q=85",
  "royal-clash": "https://images.unsplash.com/photo-1758101308952-b2e3d7eb449b?auto=format&fit=crop&w=1600&q=85",
  "turbo-spin": "https://images.unsplash.com/photo-1573788583106-acf6c8f3f0b5?auto=format&fit=crop&w=1600&q=85",
  "champions": "https://images.unsplash.com/photo-1517927033932-b3d18e61fb3a?auto=format&fit=crop&w=1600&q=85",
  "fire-temple": "https://images.unsplash.com/photo-1600160366979-6ba227486e30?auto=format&fit=crop&w=1600&q=85",
  "neon-arcade": "https://images.unsplash.com/photo-1655538291845-53d8c7dccc53?auto=format&fit=crop&w=1600&q=85",
};

type Props = { title: string; balance: number; onBack: () => void; onBalance: (balance: number) => void };

export default function GameArena({ title, balance, onBack, onBalance }: Props) {
  const game = games.find((item) => item.name === title) ?? games[0];
  const [phase, setPhase] = useState<"ready" | "playing" | "finished">("ready");
  const [busy, setBusy] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [seconds, setSeconds] = useState(15);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState("");
  const [roundId, setRoundId] = useState("");
  const [sequence, setSequence] = useState<number[]>([]);
  const [sequenceInput, setSequenceInput] = useState<number[]>([]);
  const [target, setTarget] = useState(0);
  const [meter, setMeter] = useState(0);
  const [meterDirection, setMeterDirection] = useState(1);
  const [message, setMessage] = useState("");

  const finish = useCallback((finalScore: number, text: string) => {
    if (phase !== "playing") return;
    setScore(finalScore);
    setResult(text);
    setPhase("finished");
    fetch("/api/games/arena", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: roundId, points: finalScore, outcome: text }),
    }).then(async response => {
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setMessage(data.error || "Your result could not be saved.");
      }
    }).catch(() => setMessage("Your result could not be saved. Check your connection."));
  }, [phase, roundId]);

  useEffect(() => {
    if (phase !== "playing" || !["orbit-quest", "gold-rush", "starfall", "neon-arcade"].includes(game.id)) return;
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [phase, game.id]);

  useEffect(() => {
    if (phase === "playing" && seconds === 0) finish(score, `Time is up. You scored ${score} points.`);
  }, [phase, seconds, score, finish]);

  useEffect(() => {
    if (phase !== "playing" || game.id !== "turbo-spin") return;
    const timer = window.setInterval(() => setMeter((value) => {
      const next = value + meterDirection * 2.5;
      if (next >= 100) { setMeterDirection(-1); return 100; }
      if (next <= 0) { setMeterDirection(1); return 0; }
      return next;
    }), 30);
    return () => window.clearInterval(timer);
  }, [phase, game.id, meterDirection]);

  useEffect(() => {
    if (phase !== "playing" || game.id !== "neon-arcade") return;
    const timer = window.setInterval(() => setTarget(Math.floor(Math.random() * 4)), 700);
    return () => window.clearInterval(timer);
  }, [phase, game.id]);

  const start = async () => {
    if (busy || phase === "playing") return;
    setBusy(true); setMessage("");
    try {
      const id = crypto.randomUUID();
      const response = await fetch("/api/games/arena", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ game: game.id, stake: game.cost, requestId: id }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) setAuthRequired(true);
        throw new Error(data.error || "Could not start this game.");
      }
      if (typeof data.balance === "number") onBalance(data.balance);
      setAuthRequired(false);
      setRoundId(id);
      setScore(0); setAttempts(0); setSeconds(15); setSequence([]); setSequenceInput([]);
      setTarget(0); setMeter(0); setMeterDirection(1); setResult(""); setPhase("playing");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start this game.");
    } finally { setBusy(false); }
  };

  const tapScore = (amount = 1) => setScore((value) => value + amount);
  const memoryOptions = useMemo(() => [0, 1, 2, 3], []);
  const makeSequence = () => {
    const next = Array.from({ length: 4 }, () => Math.floor(Math.random() * 4));
    setSequence(next); setSequenceInput([]);
  };
  const memoryTap = (value: number) => {
    const next = [...sequenceInput, value]; setSequenceInput(next);
    if (sequence[sequenceInput.length] !== value) { finish(0, "The sequence was broken. Try the temple again."); return; }
    if (next.length === sequence.length) {
      const correct = next.every((item, index) => item === sequence[index]);
      finish(correct ? 20 : 0, correct ? "Perfect memory. You completed the temple trial." : "The sequence was broken. Try the temple again.");
    }
  };

  return <section className={`ss-gameplay ss-gameplay-${game.accent}`}>
    <button className="ss-game-back" onClick={onBack}><ArrowLeft size={16}/> All games</button>
    <div className="ss-gameplay-head">
      <div><span className="ss-eyebrow">SETTA GAME ARENA</span><h1>{game.name}</h1><p>{game.goal}</p></div>
      <div className="ss-game-cost"><Coins size={17}/><b>{game.cost.toLocaleString()} SC</b><small>Entry per round</small><span className="ss-game-wallet">Wallet: {balance.toLocaleString()} SC</span></div>
    </div>
    <div className="ss-game-stage">
      {phase === "ready" && <div className="ss-game-ready"><div className="ss-game-ready-art ss-game-ready-photo"><img src={gameImages[game.id]} alt={game.name + " game photograph"} /></div><span className="ss-eyebrow">{game.type.toUpperCase()}</span><h2>Ready when you are</h2><p>Your available balance is {balance.toLocaleString()} SC. Starting a round deducts {game.cost.toLocaleString()} SC. {balance < game.cost ? "You need more demo credits to play." : "Your balance will be checked before the round begins."}</p><p className="ss-game-demo-disclosure">Demo mode only. There are no cash deposits, cash withdrawals or cash payouts in this version.</p><button className="ss-game-primary" disabled={busy || balance < game.cost} onClick={start}>{busy ? "Starting round…" : balance < game.cost ? "Insufficient balance" : "Play now"} <ArrowRight size={16}/></button>{message && <p className="ss-game-error" role="alert">{message}</p>}{authRequired && <div className="ss-game-auth-actions"><p>Sign in or create an account to continue with this game.</p><Link href={`/sign-in?callbackUrl=${encodeURIComponent(`/?game=${game.id}`)}`}>Sign in</Link><Link href={`/register?callbackUrl=${encodeURIComponent(`/?game=${game.id}`)}`}>Sign up</Link></div>}</div>}
      {phase === "playing" && <div className="ss-game-playing">
        <div className="ss-game-hud"><span>ROUND IN PROGRESS</span><b>{["orbit-quest","gold-rush","starfall","neon-arcade"].includes(game.id) ? `${seconds}s` : game.id==="royal-clash" ? `DUEL ${Math.min(attempts+1,5)}/5` : game.id==="champions" ? `SHOT ${Math.min(attempts+1,5)}/5` : "YOUR TURN"}</b><strong>{score} PTS</strong></div>
        {game.id === "orbit-quest" && <><h2>Hit the orbit target</h2><button className="ss-orbit-target" onClick={() => tapScore()} aria-label="Hit orbit target"><span>+</span></button><p>Every hit adds one point.</p></>}
        {game.id === "gold-rush" && <><h2>Mine the gold</h2><button className="ss-gold-button" onClick={() => tapScore(5)}><Coins size={30}/> COLLECT GOLD</button><p>Each gold piece is worth five points.</p></>}
        {game.id === "starfall" && <><h2>Catch the stars</h2><div className="ss-starfield">✦　✧　✦</div><button className="ss-game-primary" onClick={() => tapScore(2)}>Catch a star</button><p>Each caught star adds two points.</p></>}
        {game.id === "neon-arcade" && <><h2>Hit the glowing target</h2><div className="ss-neon-grid">{[0,1,2,3].map((item) => <button key={item} className={target === item ? "lit" : ""} onClick={() => item === target ? tapScore(3) : setScore((value) => Math.max(0, value - 1))} aria-label={`Target ${item + 1}`}/>)}</div><p>Hit the lit square for three points.</p></>}
        {game.id === "royal-clash" && <><h2>Choose your champion</h2><p>Win a best-of-five duel. Crown beats Blade, Blade beats Shield, Shield beats Crown.</p><div className="ss-game-choices">{["Crown","Shield","Blade"].map((choice) => <button key={choice} onClick={() => { const opponent = ["Crown","Shield","Blade"][Math.floor(Math.random()*3)]; const win = (choice==="Crown"&&opponent==="Blade")||(choice==="Blade"&&opponent==="Shield")||(choice==="Shield"&&opponent==="Crown"); const draw = choice===opponent; const nextScore = score+(win?10:draw?3:0); const nextAttempt = attempts+1; setScore(nextScore); setAttempts(nextAttempt); setMessage(`You chose ${choice}. Arena chose ${opponent}. ${win?"You win":draw?"Draw":"Arena wins"}.`); if(nextAttempt>=5) finish(nextScore,`Five duels complete. Final score: ${nextScore} points.`); }}>{choice}</button>)}</div><small>Duel {Math.min(attempts+1,5)} of 5</small>{message && <p>{message}</p>}</>}
        {game.id === "turbo-spin" && <><h2>Stop inside the target zone</h2><div className="ss-turbo-track"><div className="ss-turbo-zone"/><div className="ss-turbo-pointer" style={{left:`${meter}%`}}/></div><strong className="ss-turbo-readout">{Math.round(meter)}% POWER</strong><button className="ss-game-primary" onClick={() => { const points = meter >= 70 && meter <= 90 ? 25 : meter >= 55 && meter <= 99 ? 10 : 0; finish(points, points===25?"Bullseye. Perfect timing.":points===10?"Close to the target. You earned 10 points.":"The timing was off. No points this round."); }}>STOP METER</button><p>The blue zone scores 25 points.</p></>}
        {game.id === "champions" && <><h2>Penalty shootout</h2><p>Choose a corner for each of your five shots.</p><div className="ss-game-choices">{["Left","Centre","Right"].map((choice) => <button key={choice} onClick={() => { const nextScore = score + (Math.random() > .38 ? 1 : 0); const nextAttempt = attempts + 1; setAttempts(nextAttempt); if (nextAttempt >= 5) finish(nextScore, `Shootout complete. ${nextScore} goals scored from five shots.`); else setScore(nextScore); }}>{choice}</button>)}</div><small>Goals: {score} · Shots: {attempts} / 5</small></>}
        {game.id === "fire-temple" && <><h2>Remember the symbols</h2>{sequence.length === 0 ? <button className="ss-game-primary" onClick={makeSequence}>Reveal sequence</button> : <><div className="ss-memory-sequence">{sequence.map((value, index) => <span key={index}>{["◆","●","▲","■"][value]}</span>)}</div><p>Tap the symbols in the same order.</p><div className="ss-game-choices">{memoryOptions.map((value) => <button key={value} onClick={() => memoryTap(value)}>{["◆","●","▲","■"][value]}</button>)}</div></>}</>}
        <button className="ss-game-quit" onClick={() => finish(score, `Round ended. Final score: ${score} points.`)}>End round</button>
      </div>}
      {phase === "finished" && <div className="ss-game-finished"><Trophy size={38}/><span className="ss-eyebrow">ROUND COMPLETE</span><h2>{score} points</h2><p>{result}</p><p className="ss-game-note">The entry fee has been deducted. Points are recorded for demo gameplay only and are not cash or withdrawable rewards.</p>{message && <p className="ss-game-error" role="alert">{message}</p>}<button className="ss-game-primary" onClick={() => { setPhase("ready"); setMessage(""); }}>Play another round</button></div>}
    </div>
  </section>;
}
