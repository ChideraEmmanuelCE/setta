"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowUpRight, CheckCircle2, CircleDot, CircleHelp, Clock3, Coins, Dices, Gift, Gamepad2, Grid3X3, Palette, RotateCw, ShieldCheck, Spade, Target, Trophy, Users } from "lucide-react";

const gameOptions = [
  { name:"Even or Odd",category:"QUICK PICK",description:"Call whether the hidden number from 1 to 100 is even or odd.",odds:"50% EVEN · 50% ODD",icon:"01",choices:[["EVEN","Even","Numbers divisible by two"],["ODD","Odd","Numbers not divisible by two"]] },
  { name:"Spin the Bottle",category:"SOCIAL GAME",description:"Get a random conversation prompt to bring your group together.",odds:"1 OF 8 PROMPTS",icon:"02",choices:[] },
  { name:"Lucky Spin",category:"WHEEL GAME",description:"Spin five equal slices with XP rewards from zero to 25.",odds:"5 EQUAL SLICES · 20% EACH",icon:"03",choices:[] },
  { name:"Coin Flip",category:"QUICK GUESS",description:"Call heads or tails before the committed coin flip is revealed.",odds:"50% HEADS · 50% TAILS",icon:"04",choices:[["HEADS","Heads","Pick the coin face"],["TAILS","Tails","Pick the coin face"]] },
  { name:"High or Low",category:"CARD GUESS",description:"Predict the value of a card from 1 to 13. Eight and above is high; six and below is low. Seven is a push.",odds:"6 LOW · 1 PUSH · 6 HIGH",icon:"05",choices:[["LOW","Low","Card value 1–6"],["HIGH","High","Card value 8–13"]] },
  { name:"Mystery Boxes",category:"HIDDEN REWARD",description:"Choose one of five sealed boxes. The committed winning box is revealed after your pick.",odds:"1 WINNING BOX IN 5",icon:"06",choices:[1,2,3,4,5].map(n=>[`BOX_${n}`,`Box ${n}`,"Choose this sealed box"]) },
  { name:"Safe Tiles",category:"PICK & REVEAL",description:"Choose one of nine tiles. Eight are safe; one hides the trap.",odds:"8 SAFE TILES · 1 TRAP",icon:"07",choices:[1,2,3,4,5,6,7,8,9].map(n=>[`TILE_${n}`,String(n),"Select tile"]) },
  { name:"Target Dice",category:"DICE CHALLENGE",description:"Pick the total you think two six-sided dice will roll. Exact hits earn more XP; one away earns a smaller reward.",odds:"36 EQUALLY LIKELY ROLLS",icon:"08",choices:[2,3,4,5,6,7,8,9,10,11,12].map(n=>[`DICE_${n}`,String(n),n===7?"Most common total":"Target total"]) },
  { name:"Hot Seat Draw",category:"SOCIAL DRAW",description:"Pick a seat from eight. The committed draw selects the hot seat and reveals its challenge if you match.",odds:"1 OF 8 SEATS",icon:"09",choices:[1,2,3,4,5,6,7,8].map(n=>[`SEAT_${n}`,`Seat ${n}`,"Choose a seat"]) },
  { name:"Color Drop",category:"COLOUR PICK",description:"Choose the colour where the drop will land. Four colours have equal probability.",odds:"25% PER COLOUR",icon:"10",choices:[["RED","Red",""],["BLUE","Blue",""],["YELLOW","Yellow",""],["GREEN","Green",""]] },
] as const;

type GameName = typeof gameOptions[number]["name"];

function GameArtwork({game,rotation}:{game:GameName;rotation:number}){
  return <div className={`game-artwork game-artwork-${game.toLowerCase().replaceAll(" ","-")}`} aria-hidden="true">
    {game==="Even or Odd"&&<div className="game-art-numbers"><b>24</b><b>37</b></div>}
    {game==="Spin the Bottle"&&<div className="game-art-bottle"><RotateCw size={38}/></div>}
    {game==="Lucky Spin"&&<div className="game-art-wheel" style={{transform:`rotate(${rotation}deg)`}}><span>0 XP</span><span>5 XP</span><span>10 XP</span><span>15 XP</span><span>25 XP</span></div>}
    {game==="Coin Flip"&&<div className="game-art-coin"><Coins size={43}/><b> S </b></div>}
    {game==="High or Low"&&<div className="game-art-cards"><b><span>8</span><Spade size={18}/></b><b><span>K</span><Spade size={18}/></b></div>}
    {game==="Mystery Boxes"&&<div className="game-art-boxes">{[1,2,3,4,5].map(n=><span key={n}><Gift size={18}/></span>)}</div>}
    {game==="Safe Tiles"&&<div className="game-art-tiles">{Array.from({length:9},(_,n)=><span key={n}>{n===4?<Target size={14}/>:<i/>}</span>)}</div>}
    {game==="Target Dice"&&<div className="game-art-dice"><Dices size={48}/><b>7</b></div>}
    {game==="Hot Seat Draw"&&<div className="game-art-seats">{Array.from({length:8},(_,n)=><span key={n}><Users size={15}/></span>)}</div>}
    {game==="Color Drop"&&<div className="game-art-colors"><i/><i/><i/><i/></div>}
  </div>;
}

function GameTabIcon({game}:{game:GameName}){
  if(game==="Even or Odd")return <CircleDot size={15}/>;
  if(game==="Spin the Bottle"||game==="Lucky Spin")return <RotateCw size={15}/>;
  if(game==="Coin Flip")return <Coins size={15}/>;
  if(game==="High or Low")return <Spade size={15}/>;
  if(game==="Mystery Boxes")return <Gift size={15}/>;
  if(game==="Safe Tiles")return <Grid3X3 size={15}/>;
  if(game==="Target Dice")return <Target size={15}/>;
  if(game==="Hot Seat Draw")return <Users size={15}/>;
  return <Palette size={15}/>;
}

type Commitment = {id:string;requestId:string;game:GameName;serverSeedHash:string;clientSeed:string;nonce:number};
type FairnessProof = {serverSeedHash:string;serverSeed:string;clientSeed:string;nonce:number;digest:string};
type Play = {id:string;game:string;selection:string|null;outcome:string;points:number;createdAt:string;commitmentId?:string|null;fairness:FairnessProof|null};

export default function GamesPage(){
  const {status}=useSession();
  const [selectedGame,setSelectedGame]=useState<GameName>("Even or Odd");
  const [selectedChoice,setSelectedChoice]=useState<string>("");
  const [history,setHistory]=useState<Play[]>([]);
  const [totalXp,setTotalXp]=useState(0);
  const [result,setResult]=useState<Play|null>(null);
  const [commitment,setCommitment]=useState<Commitment|null>(null);
  const [wheelRotation,setWheelRotation]=useState(0);
  const [welcomeSpin,setWelcomeSpin]=useState(false);
  const [loading,setLoading]=useState(false);
  const [historyLoading,setHistoryLoading]=useState(true);
  const [error,setError]=useState("");
  const activeGame=gameOptions.find(item=>item.name===selectedGame)!;

  const loadHistory=useCallback(async()=>{
    if(status!=="authenticated"){setHistoryLoading(false);return;}
    try{const response=await fetch("/api/games/play",{cache:"no-store"});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Game history could not be loaded.");setHistory(Array.isArray(payload.plays)?payload.plays:[]);setTotalXp(Number(payload.totalXp)||0);}
    catch(reason){setError(reason instanceof Error?reason.message:"Game history could not be loaded.");}
    finally{setHistoryLoading(false);}
  },[status]);
  useEffect(()=>{const params=new URLSearchParams(window.location.search);const requested=params.get("game");const match=gameOptions.find(item=>item.name===requested);if(match)setSelectedGame(match.name);if(params.get("welcome")==="1")setWelcomeSpin(true);},[]);
  useEffect(()=>{void loadHistory();},[loadHistory]);

  const prepareRound=async()=>{
    if(status!=="authenticated"){window.location.href="/sign-in";return;}
    setLoading(true);setError("");setResult(null);setCommitment(null);setSelectedChoice("");
    try{const response=await fetch("/api/games/commit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({game:selectedGame,requestId:crypto.randomUUID(),clientSeed:crypto.randomUUID()})});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"A fairness commitment could not be prepared.");setCommitment(payload.commitment);}
    catch(reason){setError(reason instanceof Error?reason.message:"A fairness commitment could not be prepared.");}
    finally{setLoading(false);}
  };
  const resolveRound=async(choice?:string)=>{
    if(!commitment)return;
    if(activeGame.choices.length&&!choice){setError("Choose an option before revealing the result.");return;}
    setLoading(true);setError("");
    try{const body={game:selectedGame,commitmentId:commitment.id,requestId:commitment.requestId,...(choice?{selection:choice}:{})};const response=await fetch("/api/games/play",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"This round could not be resolved.");if(selectedGame==="Lucky Spin"){const prizeIndex=payload.play.points===25?4:payload.play.points===15?3:payload.play.points===10?2:payload.play.points===5?1:0;setWheelRotation(current=>current+1800-(prizeIndex*72+36));}setResult({...payload.play,fairness:payload.fairness||null});setCommitment(null);await loadHistory();}
    catch(reason){setError(reason instanceof Error?reason.message:"This round could not be resolved.");}
    finally{setLoading(false);}
  };
  const changeGame=(game:GameName)=>{setSelectedGame(game);setSelectedChoice("");setCommitment(null);setResult(null);setError("");};

  return <main className="games-shell">
    <header className="games-nav"><Link href="/" className="public-match-brand"><span>S</span> Setta</Link><Link href="/" className="games-back"><ArrowLeft size={14}/> Home</Link></header>
    <section className="games-main">
      {welcomeSpin&&<div className="welcome-spin-banner"><strong>Welcome to Setta.</strong><span>Your first prize spin is ready. Spin the wheel to reveal your welcome XP.</span></div>}
      <div className="games-heading"><span>SETTA GAME ROOM · 10 GAMES AVAILABLE</span><h1>Pick your<br/><em>next game.</em></h1><p>Ten distinct game formats. Every result is generated server-side, committed before play and revealed for independent verification.</p></div>
      <div className="games-layout">
        <section className="game-play-panel">
          <div className="game-panel-kicker"><Gamepad2 size={14}/> CHOOSE YOUR GAME</div>
          <div className="game-tabs">{gameOptions.map(item=><button key={item.name} className={selectedGame===item.name?"is-selected":""} onClick={()=>changeGame(item.name)}><span className="game-tab-icon"><GameTabIcon game={item.name}/></span><b>{item.name}</b><small>{item.category}</small></button>)}</div>
          <div className="game-active">
            <div className="game-active-top"><span>{activeGame.category}</span><span><ShieldCheck size={13}/> COMMIT–REVEAL</span></div>
            <h2>{selectedGame}</h2><p>{activeGame.description}</p><GameArtwork game={selectedGame} rotation={wheelRotation}/>
            <div className="game-odds"><span>ROUND PROBABILITY</span><strong>{activeGame.odds}</strong></div>
            {status==="authenticated"?<>
              {!commitment&&!result&&<button className="game-play-button" onClick={()=>void prepareRound()} disabled={loading}>{loading?"Preparing secure round…":"Prepare round"} <ShieldCheck size={16}/></button>}
              {commitment&&<div className="fairness-commitment"><span>SERVER SEED HASH · COMMITTED BEFORE PLAY</span><code>{commitment.serverSeedHash}</code><p>Commitment published. Make your choice now; the server will reveal the seed after resolving this round.</p>
                {activeGame.choices.length>0?<><div className={activeGame.name==="Color Drop"?"game-choice-grid game-choice-grid-colors":activeGame.choices.length>4?"game-choice-grid game-choice-grid-dense":"game-choice-grid"}>{activeGame.choices.map(([value,label,description])=><button type="button" key={value} aria-pressed={selectedChoice===value} className={`${selectedChoice===value?"is-picked":""} game-choice-${value.toLowerCase()}`} onClick={()=>setSelectedChoice(value)} disabled={loading}><strong>{label}</strong>{description&&<small>{description}</small>}</button>)}</div><button className="game-play-button game-reveal-button" onClick={()=>void resolveRound(selectedChoice)} disabled={loading||!selectedChoice}>{loading?"Resolving committed round…":"Lock choice & reveal result"} <ShieldCheck size={16}/></button></>:<button className="game-play-button" onClick={()=>void resolveRound()} disabled={loading}>{loading?"Resolving committed round…":selectedGame==="Lucky Spin"?"Spin the wheel":"Reveal your prompt"} <RotateCw size={16}/></button>}
              </div>}
              {result&&<div className="game-result"><div className="game-result-head"><CheckCircle2 size={17}/> ROUND COMPLETE <span>+{result.points} XP</span></div><p>{result.outcome}</p>{result.fairness&&<details className="fairness-reveal"><summary>Reveal fairness proof</summary><dl><dt>Server seed</dt><dd>{result.fairness.serverSeed}</dd><dt>Client seed</dt><dd>{result.fairness.clientSeed}</dd><dt>Nonce</dt><dd>{result.fairness.nonce}</dd><dt>Outcome digest</dt><dd>{result.fairness.digest}</dd></dl></details>}<Link className="game-verify-link" href={"/games/verify/"+result.id} target="_blank">Verify this round <ArrowUpRight size={13}/></Link><button className="game-again" onClick={()=>{setResult(null);void prepareRound()}} disabled={loading}>Play another round <RotateCw size={14}/></button></div>}
            </>:status==="loading"?<div className="game-auth-note">Checking your account…</div>:<div className="game-auth-note"><p>Sign in to play and save your results.</p><Link href="/sign-in">Sign in to play <ArrowUpRight size={14}/></Link></div>}
            {loading&&<div className="game-loading-line"><i/></div>}{error&&<p className="game-error" role="alert">{error}</p>}
          </div>
          <div className="game-integrity-note"><CircleHelp size={15}/><span>Each round uses a SHA-256 server-seed commitment and HMAC-SHA256 outcome. XP is progression-only and has no cash value. No wallet tokens are charged.</span></div>
        </section>
        <aside className="game-history-panel">
          <div className="game-history-head"><div><span>YOUR PROGRESS</span><h2>Recent rounds</h2></div><Trophy size={18}/></div>
          <div className="game-xp-total"><span>TOTAL XP EARNED IN HISTORY</span><strong>{totalXp.toLocaleString()} <small>XP</small></strong></div>
          {historyLoading?<div className="game-history-empty">Loading your rounds…</div>:history.length?<div className="game-history-list">{history.slice(0,10).map(item=><article key={item.id}><div><strong>{item.game}</strong><small><Clock3 size={11}/>{new Date(item.createdAt).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</small></div><div className="game-history-actions"><b className={item.points>0?"has-xp":""}>{item.points>0?"+":""}{item.points} XP</b>{item.commitmentId&&<Link href={"/games/verify/"+item.id}>Verify</Link>}</div></article>)}</div>:<div className="game-history-empty"><Gamepad2 size={20}/><strong>Your first round starts here.</strong><p>Complete a game to see your activity and XP record.</p></div>}
        </aside>
      </div>
    </section>
    <footer className="games-footer"><Link href="/"><ArrowLeft size={13}/> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
