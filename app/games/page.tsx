"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowUpRight, CheckCircle2, CircleDot, CircleHelp, Clock3, Coins, Dices, Gift, Gamepad2, Grid3X3, Palette, RotateCw, ShieldCheck, Spade, Target, Trophy, Users, Volume2, VolumeX } from "lucide-react";
import { playGameSound } from "@/lib/games/sound-effects";
import { isLaunchGameEnabled } from "@/lib/games/availability";
import { readJsonResponse } from "@/lib/client/read-json-response";

const gameOptions = [
  { name:"Even or Odd",category:"QUICK PICK",description:"Call whether the hidden number from 1 to 100 is even or odd.",odds:"50% EVEN · 50% ODD",icon:"01",choices:[["EVEN","Even","Numbers divisible by two"],["ODD","Odd","Numbers not divisible by two"]] },
  { name:"Spin the Bottle",category:"SEAT DRAW",description:"Spin the bottle and see which of eight seats it points to.",odds:"8 EQUAL SEATS · 12.5% EACH",icon:"02",choices:[] },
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

function GameArtwork({game,rotation,animating=false}:{game:GameName;rotation:number;animating?:boolean}){
  return <div className={`game-artwork game-artwork-${game.toLowerCase().replaceAll(" ","-")}`} data-animating={animating?"true":"false"} aria-hidden="true">
    {game==="Even or Odd"&&<div className="game-art-numbers"><b>24</b><b>37</b></div>}
    {game==="Spin the Bottle"&&<div className="game-art-bottle-stage"><span className="bottle-stage-glow"/><div className="bottle-seat-ring">{Array.from({length:8},(_,n)=><span key={n} className={n===Number(rotation%360/45)? "is-target-seat":""}> {n+1} </span>)}</div><div className="game-art-bottle" style={{transform:`rotate(${rotation}deg)`}}><svg viewBox="0 0 92 190" role="img" aria-label="Glass bottle"><defs><linearGradient id="bottleGlass" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#e5fff0" stopOpacity=".95"/><stop offset=".28" stopColor="#76c99a" stopOpacity=".75"/><stop offset=".58" stopColor="#1d8056" stopOpacity=".94"/><stop offset="1" stopColor="#0d4938"/></linearGradient><linearGradient id="bottleShine" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".8"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient></defs><path d="M35 7h22v26c0 8 4 13 13 22 7 7 10 15 10 26v79c0 13-9 22-22 22H34c-13 0-22-9-22-22V81c0-11 3-19 10-26 9-9 13-14 13-22V7Z" fill="url(#bottleGlass)" stroke="#eafff2" strokeWidth="2"/><path d="M34 8h24v18H34z" fill="#e8f3e9" stroke="#fff" strokeWidth="1.5"/><path d="M33 3h26v8H33z" rx="2" fill="#d5e3d8"/><path d="M20 86c0-10 4-17 10-24 5-5 8-10 9-16h6c-2 11-6 18-13 25-6 6-7 11-7 20v61c0 9 4 15 11 18-10-1-16-8-16-18V86Z" fill="url(#bottleShine)"/><rect x="20" y="94" width="54" height="43" rx="5" fill="#f5f0dc"/><path d="M26 101h42v29H26z" fill="#176a4b"/><text x="47" y="119" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="800" letterSpacing="1">SETTA</text><path d="M29 145h36" stroke="#d8f4e3" strokeWidth="2" opacity=".7"/></svg></div><span className="bottle-spin-hint">TAP TO SPIN</span></div>}
    {game==="Lucky Spin"&&<div className="game-art-wheel" style={{transform:`rotate(${rotation}deg)`}}>{["0x","0.5x","0.75x","1x","1.2x","1.5x","2x","3x","5x","10x"].map(label=><span key={label}>{label}</span>)}</div>}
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
  if(game==="Spin the Bottle")return <svg className="game-mini-bottle" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 2h6v4c0 1.5 1 2.5 2.5 4S20 13 20 15v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5c0-2 1-3.5 2.5-5S9 7.5 9 6V2Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 3h6M7 15h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>;
  if(game==="Lucky Spin")return <RotateCw size={15}/>;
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
  const [showInstructions,setShowInstructions]=useState(false);
  const [gameLaunched,setGameLaunched]=useState(false);
  const [soundEnabled,setSoundEnabled]=useState(true);
  const [animating,setAnimating]=useState(false);
  const activeGame=gameOptions.find(item=>item.name===selectedGame)!;
  const revealedNumber = selectedGame==="Even or Odd" && result ? Number(result.outcome.match(/number was (\d+)/i)?.[1] || 0) : 0;
  const instructionCopy:Record<GameName,{intro:string;steps:string[];tip:string}> = {
    "Even or Odd":{intro:"A number between 1 and 100 is picked after your choice is locked. Call its parity before the reveal.",steps:["Choose EVEN if the number divides by 2 with no remainder.","Choose ODD if it does not divide evenly by 2.","Reveal the number. A correct call earns 10 XP."],tip:"Example: 24 is even. 37 is odd."},
    "Spin the Bottle":{intro:"Spin the bottle to select one of eight seats arranged around the play area.",steps:["Start a secured round before the spin.","Watch the bottle rotate and slow to a stop.","The seat the bottle points to is the selected seat."],tip:"All eight seats have an equal 12.5% chance. This version is a seat-selection game, not a cash wager."},
    "Lucky Spin":{intro:"Spin once to reveal one of ten weighted reward multipliers. This release awards demo XP only.",steps:["Tap Spin the wheel to reveal the result.","Each slice has a different probability.","Your demo XP reward is added to your game history."],tip:"The 0x–10x labels are demo multipliers, not cash or withdrawable value."},
    "Coin Flip":{intro:"Pick heads or tails before the coin is flipped.",steps:["Choose HEADS or TAILS.","Lock your pick and reveal the coin.","A correct prediction earns 10 XP."],tip:"The two sides have equal probability."},
    "High or Low":{intro:"Predict whether the next card is high or low.",steps:["Choose LOW for cards 1–6 or HIGH for 8–13.","Lock your prediction and reveal the card.","A correct prediction earns 15 XP. A 7 is a push."],tip:"Seven is neither high nor low, so it cannot win either call."},
    "Mystery Boxes":{intro:"Pick one sealed box and see whether it contains the reward.",steps:["Choose one of the five boxes.","Lock your box and open the reveal.","Find the reward box to earn 25 XP."],tip:"There is one reward box in every round."},
    "Safe Tiles":{intro:"Choose one tile from the 3 × 3 board and see if it is safe.",steps:["Select one of the nine tiles.","Lock your selection and reveal the board.","A safe tile earns XP."],tip:"The round contains eight safe tiles and one trap."},
    "Target Dice":{intro:"Predict the total of two six-sided dice.",steps:["Choose a total from 2 to 12.","Lock your target and roll the dice.","An exact hit earns more XP; a one-away result earns less."],tip:"Seven is the most common total with two dice."},
    "Hot Seat Draw":{intro:"Choose a seat. The draw selects one seat and its group challenge.",steps:["Pick one of the eight seats.","Lock your seat and reveal the draw.","If your seat matches, take on the revealed prompt."],tip:"One seat is selected in each round."},
    "Color Drop":{intro:"Choose the colour you think the drop will land on.",steps:["Pick red, blue, yellow or green.","Lock your colour and release the drop.","A correct colour earns XP."],tip:"All four colours have an equal chance."}
  };

  const loadHistory=useCallback(async()=>{
    if(status!=="authenticated"){setHistoryLoading(false);return;}
    try{const response=await fetch("/api/games/play",{cache:"no-store"});const payload=await readJsonResponse<{plays?:Play[];totalXp?:number;error?:string}>(response);if(!response.ok)throw new Error(payload.error||"Game history could not be loaded.");setHistory(Array.isArray(payload.plays)?payload.plays:[]);setTotalXp(Number(payload.totalXp)||0);}
    catch(reason){setError(reason instanceof Error?reason.message:"Game history could not be loaded.");}
    finally{setHistoryLoading(false);}
  },[status]);
  useEffect(()=>{const params=new URLSearchParams(window.location.search);const requested=params.get("game");const match=gameOptions.find(item=>item.name===requested);if(match&&isLaunchGameEnabled(match.name))setSelectedGame(match.name);if(params.get("welcome")==="1")setWelcomeSpin(true);},[]);
  useEffect(()=>{void loadHistory();},[loadHistory]);

  const prepareRound=async()=>{
    if(status!=="authenticated"){window.location.href="/sign-in";return;}
    setLoading(true);setError("");setResult(null);setCommitment(null);setSelectedChoice("");
    try{const response=await fetch("/api/games/commit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({game:selectedGame,requestId:crypto.randomUUID(),clientSeed:crypto.randomUUID()})});const payload=await readJsonResponse<{commitment:Commitment;error?:string}>(response);if(!response.ok)throw new Error(payload.error||"A fairness commitment could not be prepared.");setCommitment(payload.commitment);}
    catch(reason){setError(reason instanceof Error?reason.message:"A fairness commitment could not be prepared.");}
    finally{setLoading(false);}
  };
  const resolveRound=async(choice?:string)=>{
    if(!commitment)return;
    if(activeGame.choices.length&&!choice){setError("Choose an option before revealing the result.");return;}
    setLoading(true);setError("");setAnimating(true);if(soundEnabled)playGameSound(selectedGame);
    try{const body={game:selectedGame,commitmentId:commitment.id,requestId:commitment.requestId,...(choice?{selection:choice}:{})};const response=await fetch("/api/games/play",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const payload=await readJsonResponse<{play:Play;fairness:FairnessProof|null;error?:string}>(response);if(!response.ok)throw new Error(payload.error||"This round could not be resolved.");if(selectedGame==="Spin the Bottle"){const seatMatch=payload.play.outcome.match(/Seat (\d+)/i);const seatIndex=seatMatch?Math.max(0,Math.min(7,Number(seatMatch[1])-1)):0;setWheelRotation(current=>current+1440+((seatIndex*45-(current%360)+360)%360));}if(selectedGame==="Lucky Spin"){const multiplier=payload.play.outcome.match(/landed on ([0-9.]+x)/i)?.[1]||"0x";const prizeIndex=["0x","0.5x","0.75x","1x","1.2x","1.5x","2x","3x","5x","10x"].indexOf(multiplier);setWheelRotation(current=>current+1800-(Math.max(0,prizeIndex)*36+18));}const animationDuration=selectedGame==="Spin the Bottle"||selectedGame==="Coin Flip"||selectedGame==="Lucky Spin"?2300:1500;await new Promise(resolve=>window.setTimeout(resolve,animationDuration));setResult({...payload.play,fairness:payload.fairness||null});setAnimating(false);if(soundEnabled)playGameSound("result");setCommitment(null);await loadHistory();}
    catch(reason){setError(reason instanceof Error?reason.message:"This round could not be resolved.");}
    finally{setLoading(false);setAnimating(false);}
  };
  const changeGame=(game:GameName)=>{if(!isLaunchGameEnabled(game))return;setSelectedGame(game);setSelectedChoice("");setCommitment(null);setResult(null);setError("");setGameLaunched(false);setShowInstructions(true);};

  return <main className="games-shell">
    <header className="games-nav"><Link href="/" className="public-match-brand"><span>S</span> Setta</Link><div className="games-nav-tools"><span className="games-xp-balance"><Trophy size={13}/><b>{totalXp.toLocaleString()}</b><small>XP earned</small></span><Link href="/" className="games-back"><ArrowLeft size={14}/> Home</Link></div></header>
    <section className="games-main">
      {welcomeSpin&&<div className="welcome-spin-banner"><strong>Welcome to Setta.</strong><span>Your first prize spin is ready. Spin the wheel to reveal your welcome XP.</span></div>}
      <div className="games-heading"><span>SETTA GAME ROOM · 3 GAMES LIVE</span><h1>Pick your<br/><em>next game.</em></h1><p>Start with three games built for the first release. More formats will unlock after their gameplay and fairness checks are complete.</p></div>
      <div className="games-layout">
        <section className="game-play-panel">
          <div className="game-panel-kicker"><Gamepad2 size={14}/> CHOOSE YOUR GAME</div>
          <div className={`game-tabs${gameLaunched?" game-tabs-hidden":""}`}>{gameOptions.map(item=>{const enabled=isLaunchGameEnabled(item.name);return <button key={item.name} type="button" className={`${selectedGame===item.name?"is-selected":""}${enabled?"":" game-tab-locked"}`} onClick={()=>changeGame(item.name)} disabled={!enabled} aria-disabled={!enabled}><span className="game-tab-icon"><GameTabIcon game={item.name}/></span><b>{item.name}</b><small>{enabled?item.category:"COMING SOON"}</small></button>})}</div>
          <div className={`game-active${gameLaunched?" game-active-fullscreen":""}`}>
            {gameLaunched&&<div className="game-fullscreen-top"><button type="button" onClick={()=>{setGameLaunched(false);setCommitment(null);setResult(null);setSelectedChoice("");}} aria-label="Exit game"><ArrowLeft size={18}/><span>Exit</span></button><strong>{selectedGame}</strong><div className="game-fullscreen-tools"><span className="game-fullscreen-xp"><Trophy size={13}/>{totalXp.toLocaleString()} XP</span><button type="button" onClick={()=>setSoundEnabled(value=>!value)} aria-label={soundEnabled?"Mute game sounds":"Enable game sounds"}>{soundEnabled?<Volume2 size={18}/>:<VolumeX size={18}/>}</button><button type="button" onClick={()=>setShowInstructions(true)} aria-label="Game instructions"><CircleHelp size={19}/></button></div></div>}
            {!gameLaunched&&<button className="game-how-to" type="button" onClick={()=>setShowInstructions(true)}><CircleHelp size={14}/> How to play</button>}
            <div className="game-active-top"><span>{activeGame.category}</span><span><ShieldCheck size={13}/> COMMIT–REVEAL</span></div>
            <h2>{selectedGame}</h2><p>{selectedGame==="Even or Odd"?"Pick whether the hidden number from 1 to 100 is EVEN or ODD.":activeGame.description}</p><GameArtwork game={selectedGame} rotation={wheelRotation} animating={animating}/>
            {selectedGame==="Even or Odd"&&<div className="even-odd-stage" aria-live="polite"><span className="even-odd-stage-label">{result?"NUMBER REVEALED":commitment?"YOUR CALL IS LOCKED":"THE NUMBER IS HIDDEN"}</span><strong className={result?"is-revealed":""}>{result?revealedNumber||"—":"?"}</strong><small>{result?(revealedNumber%2===0?"EVEN NUMBER":"ODD NUMBER"):commitment?"Reveal is ready when you are":"Choose even or odd to make your call"}</small></div>}
            <details className="game-odds"><summary>Round odds & details</summary><strong>{activeGame.odds}</strong></details>
            <button className="game-open-instructions" type="button" onClick={()=>setShowInstructions(true)}>Play this game <ArrowUpRight size={15}/></button>
            {status==="authenticated"?<>
              {gameLaunched&&!commitment&&!result&&<button className="game-play-button" onClick={()=>void prepareRound()} disabled={loading}>{loading?"Preparing secure round…":"Prepare round"} <ShieldCheck size={16}/></button>}
              {commitment&&<div className="fairness-commitment"><span>ROUND SECURED · YOUR CHOICE IS NEXT</span><code>{commitment.serverSeedHash}</code><p>The result is locked before your choice is revealed. Pick one option below to finish the round.</p>
                {activeGame.choices.length>0?<><div className={activeGame.name==="Color Drop"?"game-choice-grid game-choice-grid-colors":activeGame.choices.length>4?"game-choice-grid game-choice-grid-dense":"game-choice-grid"}>{activeGame.choices.map(([value,label,description])=><button type="button" key={value} aria-pressed={selectedChoice===value} className={`${selectedChoice===value?"is-picked":""} game-choice-${value.toLowerCase()}`} onClick={()=>setSelectedChoice(value)} disabled={loading}><strong>{label}</strong>{description&&<small>{description}</small>}</button>)}</div><p className="even-odd-selection-hint" aria-live="polite">{selectedChoice?`Your pick: ${selectedGame==="Even or Odd"?(selectedChoice==="EVEN"?"EVEN":"ODD"):selectedChoice.replaceAll("_"," ")}. Ready to reveal.`:"Choose one answer to continue."}</p><button className="game-play-button game-reveal-button" onClick={()=>void resolveRound(selectedChoice)} disabled={loading||!selectedChoice}>{loading?"Revealing result…":"Confirm pick & reveal"} <ShieldCheck size={16}/></button></>:<button className="game-play-button" onClick={()=>void resolveRound()} disabled={loading}>{loading?"Resolving committed round…":selectedGame==="Lucky Spin"?"Spin the wheel":selectedGame==="Spin the Bottle"?"Spin the bottle":"Reveal your result"} <RotateCw size={16}/></button>}
              </div>}
              {result&&<div className={`game-result ${result.points>0?"game-result-earned":selectedGame==="Spin the Bottle"?"game-result-prompt":"game-result-no-xp"}`}><div className="game-result-head"><CheckCircle2 size={17}/> {selectedGame==="Spin the Bottle"?"BOTTLE RESULT":result.points>0?"XP EARNED":"ROUND COMPLETE"} <span>{result.points>0?`+${result.points} XP`:selectedGame==="Spin the Bottle"?"SEAT DRAW":"0 XP"}</span></div><p>{result.outcome}</p>{result.fairness&&<details className="fairness-reveal"><summary>Reveal fairness proof</summary><dl><dt>Server seed</dt><dd>{result.fairness.serverSeed}</dd><dt>Client seed</dt><dd>{result.fairness.clientSeed}</dd><dt>Nonce</dt><dd>{result.fairness.nonce}</dd><dt>Outcome digest</dt><dd>{result.fairness.digest}</dd></dl></details>}<Link className="game-verify-link" href={"/games/verify/"+result.id} target="_blank">Verify this round <ArrowUpRight size={13}/></Link><button className="game-again" onClick={()=>{setResult(null);void prepareRound()}} disabled={loading}>Play another round <RotateCw size={14}/></button></div>}
            </>:status==="loading"?(gameLaunched?<div className="game-auth-note">Checking your account…</div>:null):gameLaunched?<div className="game-auth-note"><p>Sign in to play and save your results.</p><Link href="/sign-in">Sign in to play <ArrowUpRight size={14}/></Link></div>:null}
            {loading&&<div className="game-loading-line"><i/></div>}{error&&<p className="game-error" role="alert">{error}</p>}
          </div>
          <details className="game-integrity-note"><summary><ShieldCheck size={14}/> Fairness & XP details</summary><span>Each round uses a SHA-256 server-seed commitment and HMAC-SHA256 outcome. XP is progression-only and has no cash value. No wallet tokens are charged.</span></details>
        </section>
        <aside className="game-history-panel">
          <div className="game-history-head"><div><span>YOUR PROGRESS</span><h2>Recent rounds</h2></div><Trophy size={18}/></div>
          <div className="game-xp-total"><span>TOTAL XP EARNED IN HISTORY</span><strong>{totalXp.toLocaleString()} <small>XP</small></strong></div>
          {historyLoading?<div className="game-history-empty">Loading your rounds…</div>:history.length?<div className="game-history-list">{history.slice(0,10).map(item=><article key={item.id}><div><strong>{item.game}</strong><small><Clock3 size={11}/>{new Date(item.createdAt).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</small></div><div className="game-history-actions"><b className={item.points>0?"has-xp":""}>{item.points>0?"+":""}{item.points} XP</b>{item.commitmentId&&<Link href={"/games/verify/"+item.id}>Verify</Link>}</div></article>)}</div>:<div className="game-history-empty"><Gamepad2 size={20}/><strong>Your first round starts here.</strong><p>Complete a game to see your activity and XP record.</p></div>}
        </aside>
      </div>
    </section>
    {showInstructions&&<div className="game-instructions-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setShowInstructions(false);}}><section className="game-instructions-modal" role="dialog" aria-modal="true" aria-labelledby="game-instructions-title"><div className="game-instructions-head"><span>READY TO PLAY</span><button type="button" onClick={()=>setShowInstructions(false)} aria-label="Close instructions">×</button></div><GameArtwork game={selectedGame} rotation={wheelRotation}/><h2 id="game-instructions-title">How to play {selectedGame}</h2><p>{instructionCopy[selectedGame].intro}</p><div className="game-instruction-steps">{instructionCopy[selectedGame].steps.map((step,index)=><Fragment key={step}><span>{index+1}</span><p>{step}</p></Fragment>)}</div><p className="game-instruction-tip">{instructionCopy[selectedGame].tip}</p><div className="game-instructions-meta"><span>ROUND INFO</span><b>{activeGame.odds}</b></div><button className="game-play-button" type="button" onClick={()=>{setShowInstructions(false);setGameLaunched(true);setSelectedChoice("");setCommitment(null);setResult(null);setError("");}}>Start game <ArrowUpRight size={16}/></button></section></div>}
    <footer className="games-footer"><Link href="/"><ArrowLeft size={13}/> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
