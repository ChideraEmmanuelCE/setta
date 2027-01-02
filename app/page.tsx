"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowRight, BarChart3, Bell, CalendarDays, Check,
  ChevronDown, ChevronLeft, ChevronRight, Clock3, Crown, Filter, Flame, Gamepad2, Gem, Gift, Home,
  Info, Menu, Radio, Search, ShieldCheck, SlidersHorizontal, Sparkles, Star, Ticket, Trophy,
  Wallet, X, Zap
} from "lucide-react";
import "./sports-demo.css";
import GameArena from "@/components/game-arena";
import WelcomeWheel from "@/components/welcome-wheel";

type Market = { id: string; name: string; odds: number };
type Event = {
  id: string; sport: string; league: string; country: string; home: string; away: string;
  homeCode: string; awayCode: string; homeLogo?: string; awayLogo?: string; start: string; state: "LIVE" | "UPCOMING";
  score?: string; minute?: string; markets: Market[]; source?: "provider" | "sample";
};
type Selection = { eventId: string; event: string; marketId: string; market: string; odds: number };
type DemoBet = { id:number; picks:Selection[]; stake:number; return:number; status:string; date:string };

const sampleEvents: Event[] = [
  { id:"ev-01", sport:"Football", league:"Premier League", country:"England", home:"Arsenal", away:"Liverpool", homeCode:"ARS", awayCode:"LIV", start:"62 min", state:"LIVE", score:"2 : 1", minute:"62'", markets:[{id:"home",name:"Arsenal",odds:2.12},{id:"draw",name:"Draw",odds:3.25},{id:"away",name:"Liverpool",odds:3.4}] },
  { id:"ev-02", sport:"Football", league:"La Liga", country:"Spain", home:"Real Madrid", away:"Sevilla", homeCode:"RMA", awayCode:"SEV", start:"78 min", state:"LIVE", score:"1 : 0", minute:"78'", markets:[{id:"home",name:"Real Madrid",odds:1.42},{id:"draw",name:"Draw",odds:4.3},{id:"away",name:"Sevilla",odds:7.2}] },
  { id:"ev-03", sport:"Football", league:"Serie A", country:"Italy", home:"Inter Milan", away:"Juventus", homeCode:"INT", awayCode:"JUV", start:"20:45", state:"UPCOMING", markets:[{id:"home",name:"Inter Milan",odds:2.05},{id:"draw",name:"Draw",odds:3.1},{id:"away",name:"Juventus",odds:3.65}] },
  { id:"ev-04", sport:"Football", league:"UEFA Champions League", country:"Europe", home:"Barcelona", away:"Bayern Munich", homeCode:"BAR", awayCode:"BAY", start:"21:00", state:"UPCOMING", markets:[{id:"home",name:"Barcelona",odds:2.3},{id:"draw",name:"Draw",odds:3.6},{id:"away",name:"Bayern Munich",odds:2.8}] },
  { id:"ev-05", sport:"Basketball", league:"NBA", country:"United States", home:"Boston Celtics", away:"LA Lakers", homeCode:"BOS", awayCode:"LAL", start:"23:30", state:"UPCOMING", markets:[{id:"home",name:"Boston Celtics",odds:1.72},{id:"draw",name:"Draw",odds:12},{id:"away",name:"LA Lakers",odds:2.15}] },
  { id:"ev-06", sport:"Football", league:"Premier League", country:"England", home:"Chelsea", away:"Tottenham", homeCode:"CHE", awayCode:"TOT", start:"Tomorrow, 17:30", state:"UPCOMING", markets:[{id:"home",name:"Chelsea",odds:2.4},{id:"draw",name:"Draw",odds:3.4},{id:"away",name:"Tottenham",odds:2.75}] },
  { id:"ev-07", sport:"Tennis", league:"ATP Tour", country:"Australia", home:"Jannik Sinner", away:"Carlos Alcaraz", homeCode:"SIN", awayCode:"ALC", start:"18:00", state:"UPCOMING", markets:[{id:"home",name:"Jannik Sinner",odds:1.88},{id:"away",name:"Carlos Alcaraz",odds:1.95}] },
  { id:"ev-08", sport:"Virtual", league:"Setta Virtual League", country:"Setta Arena", home:"City Legends", away:"United Stars", homeCode:"CL", awayCode:"US", start:"Next round · 02:00", state:"UPCOMING", markets:[{id:"home",name:"City Legends",odds:2.05},{id:"draw",name:"Draw",odds:3.2},{id:"away",name:"United Stars",odds:2.95}] },
  { id:"ev-09", sport:"Virtual", league:"Virtual Football Cup", country:"Setta Arena", home:"Metro FC", away:"Coastal Rovers", homeCode:"MFC", awayCode:"CR", start:"Next round · 02:04", state:"UPCOMING", markets:[{id:"home",name:"Metro FC",odds:1.91},{id:"draw",name:"Draw",odds:3.35},{id:"away",name:"Coastal Rovers",odds:3.8}] },
  { id:"ev-10", sport:"Virtual", league:"Virtual Basketball Series", country:"Setta Arena", home:"North Comets", away:"South Titans", homeCode:"NC", awayCode:"ST", start:"Next round · 02:08", state:"UPCOMING", markets:[{id:"home",name:"North Comets",odds:1.76},{id:"away",name:"South Titans",odds:2.12}] },
  { id:"ev-11", sport:"Virtual", league:"Virtual Tennis Tour", country:"Setta Arena", home:"Apex One", away:"Velocity Pro", homeCode:"APX", awayCode:"VPR", start:"Next round · 02:12", state:"UPCOMING", markets:[{id:"home",name:"Apex One",odds:1.83},{id:"away",name:"Velocity Pro",odds:1.97}] },
  { id:"ev-12", sport:"Virtual", league:"Virtual Football Cup", country:"Setta Arena", home:"Harbour Athletic", away:"Valley United", homeCode:"HA", awayCode:"VU", start:"Next round · 02:16", state:"UPCOMING", markets:[{id:"home",name:"Harbour Athletic",odds:2.25},{id:"draw",name:"Draw",odds:3.15},{id:"away",name:"Valley United",odds:2.7}] },
  { id:"ev-13", sport:"Baseball", league:"MLB", country:"United States", home:"New York Mets", away:"Chicago Cubs", homeCode:"NYM", awayCode:"CHC", start:"Tomorrow · 19:10", state:"UPCOMING", markets:[{id:"home",name:"New York Mets",odds:1.88},{id:"away",name:"Chicago Cubs",odds:1.96}] },
  { id:"ev-14", sport:"Volleyball", league:"Nations League", country:"International", home:"Brazil", away:"Poland", homeCode:"BRA", awayCode:"POL", start:"Tomorrow · 20:00", state:"UPCOMING", markets:[{id:"home",name:"Brazil",odds:1.75},{id:"away",name:"Poland",odds:2.08}] },
  { id:"ev-15", sport:"Cricket", league:"T20 International", country:"International", home:"India", away:"Australia", homeCode:"IND", awayCode:"AUS", start:"Tomorrow · 14:30", state:"UPCOMING", markets:[{id:"home",name:"India",odds:1.92},{id:"away",name:"Australia",odds:1.9}] },
  { id:"ev-16", sport:"Esports", league:"Global Championship", country:"International", home:"Nova Gaming", away:"Orbit Esports", homeCode:"NOVA", awayCode:"ORB", start:"Tomorrow · 18:00", state:"UPCOMING", markets:[{id:"home",name:"Nova Gaming",odds:1.84},{id:"away",name:"Orbit Esports",odds:2.02}] }
];
const sports = ["All sports","Football","Basketball","Tennis","Baseball","Volleyball","Cricket","Esports","Virtual"];
const nav = [
  {label:"Overview",icon:Home},{label:"Live",icon:Activity},{label:"Upcoming",icon:CalendarDays},
  {label:"Virtual games",icon:Zap},{label:"My bets",icon:Ticket},{label:"Results",icon:Trophy},
  {label:"Promotions",icon:Gift},{label:"Account",icon:ShieldCheck},{label:"How to play",icon:Info}
];
const fmt = (n:number) => n.toLocaleString("en-NG",{maximumFractionDigits:2});
const countryFlags:Record<string,string> = {England:"gb-eng",Spain:"es",Italy:"it",Europe:"eu","United States":"us",Australia:"au",India:"in",Brazil:"br",Poland:"pl"};
const flagFor=(country:string)=>countryFlags[country]||null;
const clubLogos:Record<string,string> = {
  Arsenal:"https://media.api-sports.io/football/teams/42.png",Liverpool:"https://media.api-sports.io/football/teams/40.png",
  "Real Madrid":"https://media.api-sports.io/football/teams/541.png",Sevilla:"https://media.api-sports.io/football/teams/536.png",
  "Inter Milan":"https://media.api-sports.io/football/teams/505.png",Juventus:"https://media.api-sports.io/football/teams/496.png",
  Barcelona:"https://media.api-sports.io/football/teams/529.png","Bayern Munich":"https://media.api-sports.io/football/teams/157.png",
  Chelsea:"https://media.api-sports.io/football/teams/49.png",Tottenham:"https://media.api-sports.io/football/teams/47.png",
  "Boston Celtics":"https://cdn.nba.com/logos/nba/1610612738/global/L/logo.svg",
  "LA Lakers":"https://cdn.nba.com/logos/nba/1610612747/global/L/logo.svg",
  "New York Mets":"https://www.mlbstatic.com/team-logos/121.svg",
  "Chicago Cubs":"https://www.mlbstatic.com/team-logos/112.svg"
};
const teamLogoFor=(event:Event,side:"home"|"away")=>(side==="home"?event.homeLogo:event.awayLogo)||clubLogos[event[side]]||null;
const teamFlagFor=(event:Event,side:"home"|"away")=>["Cricket","Volleyball"].includes(event.sport)?flagFor(event[side]):null;
const sportMark:Record<string,string>={Football:"FB",Basketball:"BK",Tennis:"TN",Baseball:"BB",Volleyball:"VB",Cricket:"CK",Esports:"ES",Virtual:"VT"};
const gameArtwork:Record<string,string>={
  "Orbit Quest":"https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?auto=format&fit=crop&w=1200&q=85",
  "Gold Rush":"https://images.unsplash.com/photo-1737815914093-becb6c9ac064?auto=format&fit=crop&w=1200&q=85",
  "Starfall":"https://images.unsplash.com/photo-1565067458639-68f719e01b76?auto=format&fit=crop&w=1200&q=85",
  "Royal Clash":"https://images.unsplash.com/photo-1758101308952-b2e3d7eb449b?auto=format&fit=crop&w=1200&q=85",
  "Turbo Spin":"https://images.unsplash.com/photo-1573788583106-acf6c8f3f0b5?auto=format&fit=crop&w=1200&q=85",
  "Champions":"https://images.unsplash.com/photo-1517927033932-b3d18e61fb3a?auto=format&fit=crop&w=1200&q=85",
  "Fire Temple":"https://images.unsplash.com/photo-1600160366979-6ba227486e30?auto=format&fit=crop&w=1200&q=85",
  "Neon Arcade":"https://images.unsplash.com/photo-1655538291845-53d8c7dccc53?auto=format&fit=crop&w=1200&q=85"
};
const gameArtFor=(name:string)=>gameArtwork[name]||"/games/orbit-quest.svg";



export default function SettaSportsDemo() {
  const [view,setView] = useState("Overview");
  const [sport,setSport] = useState("All sports");
  const [query,setQuery] = useState("");
  const [selected,setSelected] = useState<Selection[]>([]);
  const [stake,setStake] = useState("500");
  const [balance,setBalance] = useState(0);
  const [slipOpen,setSlipOpen] = useState(false);
  const [mobileNav,setMobileNav] = useState(false);
  const [detail,setDetail] = useState<Event|null>(null);
  const [dedicated,setDedicated] = useState<{kind:"game"|"sport"|"tournament"|"category";title:string;subtitle:string}|null>(null);
  const [detailTab,setDetailTab] = useState("Popular");
  const [liveDetailTab,setLiveDetailTab] = useState("Commentary");
  const [toast,setToast] = useState("");
  const [history,setHistory] = useState<DemoBet[]>([]);
  const [showBalance,setShowBalance] = useState(true);
  const [filter,setFilter] = useState("All");
  const [betType,setBetType] = useState<"multiple"|"single">("multiple");
  const [historyFilter,setHistoryFilter] = useState<"All"|"Open"|"Settled">("All");
  const [hydrated,setHydrated] = useState(false);
  const [wheelOpen,setWheelOpen] = useState(false);
  const [eventList,setEventList] = useState<Event[]>(sampleEvents);
  const [feedStatus,setFeedStatus] = useState<"loading"|"live"|"fallback">("loading");
  useEffect(()=>{
    let active=true;
    fetch("/api/sports/events",{cache:"no-store"})
      .then(async response=>{const payload=await response.json();if(!response.ok||!payload.ok)throw new Error(payload.error||"Sports feed unavailable");return payload as {events:Event[]}})
      .then(payload=>{if(!active)return;const football=Array.isArray(payload.events)?payload.events:[];setEventList([...football,...sampleEvents.filter(event=>event.sport!=="Football")]);setFeedStatus("live");})
      .catch(()=>{if(active){setEventList(sampleEvents);setFeedStatus("fallback");}});
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{
    try {
      const saved=localStorage.getItem("setta-sports-demo-v2");
      if(saved){
        const data=JSON.parse(saved);
        if(Array.isArray(data.history)){
          const safeHistory=(data.history as unknown[]).filter((value):value is DemoBet=>{
            if(!value||typeof value!=="object")return false;
            const bet=value as Partial<DemoBet>;
            return typeof bet.id==="number"&&Number.isFinite(bet.id)&&Array.isArray(bet.picks)&&bet.picks.length>0&&bet.picks.every((pick:unknown)=>!!pick&&typeof pick==="object"&&typeof (pick as Selection).eventId==="string"&&typeof (pick as Selection).event==="string"&&typeof (pick as Selection).marketId==="string"&&typeof (pick as Selection).market==="string"&&typeof (pick as Selection).odds==="number"&&Number.isFinite((pick as Selection).odds))&&typeof bet.stake==="number"&&Number.isFinite(bet.stake)&&bet.stake>=0&&typeof bet.return==="number"&&Number.isFinite(bet.return)&&bet.return>=0&&typeof bet.status==="string"&&typeof bet.date==="string";
          });
          setHistory(safeHistory);
        }
      }
    } catch { /* Ignore invalid local demo state. */ }
    const requestedGame = new URLSearchParams(window.location.search).get("game");
    const gameTitles: Record<string, string> = {
      "orbit-quest": "Orbit Quest", "gold-rush": "Gold Rush", "starfall": "Starfall",
      "royal-clash": "Royal Clash", "turbo-spin": "Turbo Spin", "champions": "Champions",
      "fire-temple": "Fire Temple", "neon-arcade": "Neon Arcade",
    };
    if (requestedGame && gameTitles[requestedGame]) {
      setDedicated({ kind: "game", title: gameTitles[requestedGame], subtitle: "Game instructions and entry details" });
      window.history.replaceState({}, "", window.location.pathname);
    }
    try {
      if (localStorage.getItem("setta-welcome-wheel-dismissed") !== "1") setWheelOpen(true);
    } catch { setWheelOpen(true); }
    setHydrated(true);
  },[]);
  useEffect(()=>{
    if(!hydrated)return;
    const params = new URLSearchParams(window.location.search);
    if(params.get("claimSpin") !== "1")return;
    fetch("/api/promotions/spin",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action:"claim"})
    }).then(async response=>{
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Your welcome reward could not be claimed.");
      if(typeof data.balance==="number")setBalance(data.balance);
      setToast(data.prize>0?`Welcome reward claimed: ${fmt(data.prize)} SC.`:"Your welcome wheel result has been processed.");
    }).catch(error=>setToast(error instanceof Error?error.message:"Your welcome reward could not be claimed."));
    window.history.replaceState({}, "", window.location.pathname);
  },[hydrated]);
  useEffect(()=>{
    if(!hydrated)return;
    let active=true;
    fetch("/api/games/arena",{cache:"no-store"})
      .then(async response=>{if(!response.ok)return null;return response.json();})
      .then(data=>{if(active&&typeof data?.balance==="number"&&Number.isFinite(data.balance))setBalance(data.balance);})
      .catch(()=>{});
    return ()=>{active=false;};
  },[hydrated]);
  useEffect(()=>{
    if(hydrated){
      try { localStorage.setItem("setta-sports-demo-v2",JSON.stringify({history})); }
      catch { /* Keep the simulator usable when browser storage is unavailable. */ }
    }
  },[balance,history,hydrated]);
  const parsedStake=Number(stake);
  const stakeAmount=Number.isFinite(parsedStake)&&parsedStake>0?parsedStake:0;
  const totalOdds = selected.reduce((v,p)=>v*p.odds,1);
  const totalStake = betType==="single" ? stakeAmount*selected.length : stakeAmount;
  const potential = betType==="single" ? selected.reduce((v,p)=>v+stakeAmount*p.odds,0) : stakeAmount*totalOdds;
  const visibleHistory=history.filter(b=>historyFilter==="All"||(historyFilter==="Open"?b.status.startsWith("Open"):!b.status.startsWith("Open")));
  const detailMarketOptions = useMemo<Market[]>(()=>{
    if(!detail)return [];
    if(detail.source==="provider")return detail.markets;
    if(detailTab==="Goals")return [{id:"goals-15",name:"Over 1.5 goals",odds:1.28},{id:"goals-25",name:"Over 2.5 goals",odds:1.82},{id:"goals-under",name:"Under 2.5 goals",odds:1.94}];
    if(detailTab==="Half time")return [{id:"half-home",name:detail.home+" half-time lead",odds:2.2},{id:"half-draw",name:"Half-time draw",odds:2.05},{id:"half-away",name:detail.away+" half-time lead",odds:3.4}];
    if(detailTab==="Player markets")return [{id:"player-shot",name:"Anytime scorer",odds:2.1},{id:"player-assist",name:"Player assist",odds:3.25},{id:"player-card",name:"Player booked",odds:2.65}];
    if(detailTab==="Match result")return detail.markets;
    return detail.markets;
  },[detail,detailTab]);
  const filtered = useMemo(()=>eventList.filter(e=>
    (view==="Virtual games"||sport==="All sports"||e.sport===sport) &&
    (view!=="Live"||e.state==="LIVE") &&
    (view!=="Upcoming"||e.state==="UPCOMING") &&
    (view!=="Virtual games"||e.sport==="Virtual") &&
    (filter==="All"||e.sport===filter) &&
    (query===""||(e.home+" "+e.away+" "+e.league+" "+e.sport).toLowerCase().includes(query.toLowerCase()))
  ),[eventList,sport,view,filter,query]);
  const notify=(message:string)=>{setToast(message);window.setTimeout(()=>setToast(""),2600);};
  const choose=(event:Event,market:Market)=>{
    setSelected(old=>{
      const existing=old.find(p=>p.eventId===event.id);
      if(existing?.marketId===market.id)return old.filter(p=>p.eventId!==event.id);
      return [...old.filter(p=>p.eventId!==event.id),{eventId:event.id,event:event.home+" vs "+event.away,marketId:market.id,market:market.name,odds:market.odds}];
    });
  };
  const placeBet=()=>{
    if(!selected.length||!Number.isFinite(stakeAmount)||stakeAmount<=0)return notify("Choose an outcome and enter a valid stake.");
    if(!Number.isFinite(totalStake)||!Number.isFinite(potential))return notify("That stake is too large. Enter a smaller amount.");
    if(totalStake>balance)return notify("Your demo balance is too low for this stake.");
    setHistory(old=>[{id:Date.now(),picks:[...selected],stake:totalStake,return:potential,status:"Open · simulation",date:new Date().toLocaleString()},...old]);
    setBalance(v=>v-totalStake);setSelected([]);setSlipOpen(false);setView("My bets");notify("Demo bet recorded. No money was used.");
  };
  const openView=(v:string)=>{setView(v);if(v==="Virtual games"){setSport("Virtual");setFilter("All");}setDetail(null);setDedicated(null);setMobileNav(false);setSlipOpen(false);};
  const openDedicated=(kind:"game"|"sport"|"tournament"|"category",title:string,subtitle:string)=>{setDedicated({kind,title,subtitle});setDetail(null);setMobileNav(false);setSlipOpen(false);};
  const heading=view==="Live"?"Live events":view==="Upcoming"?"Upcoming events":view==="Virtual games"?"Virtual games":view==="My bets"?"My bets":view==="Results"?"Results":view==="Promotions"?"Promotions":view==="Account"?"Demo account":view==="How to play"?"How to play":"Sports overview";

  return <main className={"setta-sports"+(dedicated?" ss-has-dedicated":"")+((view!=="Overview"||dedicated||detail)?" ss-not-home":"")}>
    <div className="ss-mobile-promo"><span>SETTA REWARDS</span><b>Explore the demo arena and discover new games</b><button onClick={()=>openView("Promotions")}>Explore</button></div>
    <div className="ss-mobile-brandbar">
      <Link href="/" className="ss-mobile-brand"><span className="ss-brand-symbol">S</span>setta<span>.</span></Link>
      <div><button onClick={()=>openView("Account")}>Log in</button><button onClick={()=>openView("Account")}>Join now</button></div>
    </div>
    <section className="ss-mobile-showcase">
      <div className="ss-showcase-copy"><span>WELCOME TO SETTA</span><h1>Play the<br/>moment.</h1><p>Explore sports, live events and the demo game arena.</p><button onClick={()=>openView("Overview")}>Explore Setta <ArrowRight size={15}/></button></div>
      <div className="ss-showcase-art"><div className="ss-art-orbit"/><div className="ss-art-ball">S</div><span>SETTA<br/>ARENA</span></div>
      <div className="ss-showcase-dots"><i/><i/><i/><i/></div>
    </section>
    <div className="ss-mobile-ticker"><span>SETTA UPDATE</span><b>Live fixtures are available in Sports. Demo credits have no cash value.</b></div>
    <nav className="ss-mobile-categories">
      <button onClick={()=>openDedicated("category","Hot picks","A focused collection of featured games and events.")}><span className="ss-category-mark"><Flame size={20}/></span><b>Hot</b></button>
      <button onClick={()=>openDedicated("category","Games arena","Browse every Setta demo game in its own dedicated space.")}><span className="ss-category-mark"><Gamepad2 size={20}/></span><b>Slot</b></button>
      <button onClick={()=>openDedicated("category","Live events","Explore in-play fixtures and open each match centre.")}><span className="ss-category-mark"><Radio size={20}/></span><b>Live</b></button>
      <button onClick={()=>openDedicated("category","Sports","Choose a sport to open its dedicated event screen.")}><span className="ss-category-mark"><Trophy size={20}/></span><b>Sports</b></button>
      <button onClick={()=>openDedicated("category","Blockchain","Explore the Setta blockchain and rewards information screen.")}><span className="ss-category-mark"><Gem size={20}/></span><b>Blockchain</b></button>
    </nav>
    <section className="ss-mobile-hot">
      <div className="ss-mobile-section-heading"><div><span>DISCOVER SOMETHING NEW</span><h2>Hot in the arena</h2></div><button onClick={()=>openView("Virtual games")}>View all <ArrowRight size={13}/></button></div>
      <div className="ss-mobile-game-grid">
        <button className="ss-game-tile game-one" onClick={()=>openDedicated("game","Orbit Quest","Arcade game · Demo experience")}><span className="ss-game-art"><img src={gameArtFor("Orbit Quest")} alt="Orbit Quest game artwork" loading="lazy"/><em>HOT</em></span><b>Orbit Quest</b><small>Arcade · Demo</small></button>
        <button className="ss-game-tile game-two" onClick={()=>openDedicated("game","Gold Rush","Adventure game · Demo experience")}><span className="ss-game-art"><img src={gameArtFor("Gold Rush")} alt="Gold Rush game artwork" loading="lazy"/><em>NEW</em></span><b>Gold Rush</b><small>Adventure · Demo</small></button>
        <button className="ss-game-tile game-three" onClick={()=>openDedicated("game","Starfall","Arcade game · Demo experience")}><span className="ss-game-art"><img src={gameArtFor("Starfall")} alt="Starfall game artwork" loading="lazy"/><em>HOT</em></span><b>Starfall</b><small>Arcade · Demo</small></button>
        <button className="ss-game-tile game-four" onClick={()=>openDedicated("game","Royal Clash","Strategy game · Demo experience")}><span className="ss-game-art"><img src={gameArtFor("Royal Clash")} alt="Royal Clash game artwork" loading="lazy"/><em>TOP</em></span><b>Royal Clash</b><small>Strategy · Demo</small></button>
        <button className="ss-game-tile game-five" onClick={()=>openDedicated("game","Turbo Spin","Arcade game · Demo experience")}><span className="ss-game-art"><img src={gameArtFor("Turbo Spin")} alt="Turbo Spin game artwork" loading="lazy"/><em>HOT</em></span><b>Turbo Spin</b><small>Arcade · Demo</small></button>
        <button className="ss-game-tile game-six" onClick={()=>openDedicated("game","Champions","Sports game · Demo experience")}><span className="ss-game-art"><img src={gameArtFor("Champions")} alt="Champions game artwork" loading="lazy"/><em>NEW</em></span><b>Champions</b><small>Sports · Demo</small></button>
        <button className="ss-game-tile game-seven" onClick={()=>openDedicated("game","Fire Temple","Adventure game · Demo experience")}><span className="ss-game-art"><img src={gameArtFor("Fire Temple")} alt="Fire Temple game artwork" loading="lazy"/><em>HOT</em></span><b>Fire Temple</b><small>Adventure · Demo</small></button>
        <button className="ss-game-tile game-eight" onClick={()=>openDedicated("game","Neon Arcade","Arcade game · Demo experience")}><span className="ss-game-art"><img src={gameArtFor("Neon Arcade")} alt="Neon Arcade game artwork" loading="lazy"/><em>TOP</em></span><b>Neon Arcade</b><small>Arcade · Demo</small></button>
      </div>
    </section>
    <aside className={"ss-sidebar "+(mobileNav?"ss-sidebar-open":"")}>
      <Link href="/" className="ss-brand"><span className="ss-brand-symbol">S</span><span>setta<span>.</span></span></Link>
      <div className="ss-mode"><i/> SPORTS SIMULATOR <b>DEMO</b></div>
      <div className="ss-nav-label">WORKSPACE</div>
      <nav className="ss-nav">{nav.map(item=><button key={item.label} onClick={()=>openView(item.label)} className={view===item.label?"active":""}><item.icon size={17}/><span>{item.label}</span>{item.label==="Live"&&<i className="ss-live-indicator"/>}</button>)}</nav>
      <div className="ss-nav-label ss-sports-label">SPORTS</div>
      <nav className="ss-nav ss-sports-nav">{sports.slice(1).map((s,i)=><button key={s} className={sport===s?"active":""} onClick={()=>{setSport(s);openView(s==="Virtual"?"Virtual games":"Overview");}}><span className={"ss-sport-glyph glyph-"+i}>{s.slice(0,1)}</span><span>{s}</span></button>)}</nav>
      <div className="ss-sidebar-foot">
        <div className="ss-safe"><ShieldCheck size={17}/><div><b>Demo environment</b><p>Credits have no cash value.</p></div></div>
        <button className="ss-account" onClick={()=>openView("Account")}><span className="ss-avatar">DP</span><span><b>Demo player</b><small>Free play account</small></span><ChevronDown size={15}/></button>
      </div>
    </aside>
    {mobileNav&&<button className="ss-scrim" aria-label="Close navigation" onClick={()=>setMobileNav(false)}/>}
    <section className="ss-main">
      <header className="ss-header">
        <button className="ss-menu" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={20}/></button>
        <div className="ss-crumb"><span>Setta</span><ChevronRight size={13}/><b>{heading}</b></div>
        <div className="ss-header-right">
          <div className="ss-wallet"><span className="ss-wallet-icon"><Wallet size={17}/></span><div><small>DEMO BALANCE</small><b>{showBalance?fmt(balance):"••••••"} <em>SC</em></b></div><button onClick={()=>setShowBalance(v=>!v)} aria-label="Toggle balance visibility"><Info size={15}/></button></div>
          <button className="ss-notify" aria-label="Notifications" onClick={()=>notify("You're all caught up.")}><Bell size={18}/><i/></button>
        </div>
      </header>
      <div className="ss-content">
        {dedicated ? <section className="ss-dedicated-view"><button className="ss-back ss-dedicated-back" onClick={()=>setDedicated(null)}><ChevronLeft size={17}/> Back</button><div className="ss-dedicated-hero"><span className="ss-eyebrow">SETTA / {dedicated.kind.toUpperCase()}</span><h1>{dedicated.title}</h1><p>{dedicated.subtitle}</p></div>{dedicated.kind==="game" ? <GameArena title={dedicated.title} balance={balance} onBack={()=>setDedicated(null)} onBalance={setBalance}/> : dedicated.kind==="sport" ? <div className="ss-dedicated-grid">{eventList.filter(e=>e.sport===dedicated.title).map(e=><button key={e.id} onClick={()=>{setDedicated(null);setDetail(e);}}><b>{e.home} vs {e.away}</b><small>{e.league} · {e.start}</small><ArrowRight size={15}/></button>)}</div> : dedicated.kind==="tournament" ? <div className="ss-dedicated-grid">{eventList.filter(e=>e.league===dedicated.title).map(e=><button key={e.id} onClick={()=>setDetail(e)}><b>{e.home} vs {e.away}</b><small>{e.country} · {e.start}</small><ArrowRight size={15}/></button>)}</div> : <div className="ss-dedicated-grid">{(dedicated.title==="Sports"?sports.slice(1):dedicated.title==="Hot picks"?["Orbit Quest","Gold Rush","Starfall","Royal Clash"]:dedicated.title==="Games arena"?["Orbit Quest","Gold Rush","Starfall","Royal Clash","Turbo Spin","Champions","Fire Temple","Neon Arcade"]:dedicated.title==="Live events"?["Football","Basketball","Tennis"]:["Overview","Rewards","How it works"]).map(item=><button key={item} onClick={()=>dedicated.title==="Sports"?openDedicated("sport",item,"Fixtures, competitions and event details for "+item+"."):dedicated.title==="Live events"?openView("Live"):dedicated.title==="Blockchain"?openDedicated("category",item,"Setta "+item.toLowerCase()+" information screen."):openDedicated("game",item,"Setta demo game experience")}>{dedicated.title==="Games arena"||dedicated.title==="Hot picks"?<span className="ss-game-list-mark"><img src={gameArtFor(item)} alt={item+" game artwork"} loading="lazy"/></span>:<span className="ss-game-list-mark ss-category-list-mark">{item.slice(0,1)}</span>}<span className="ss-game-list-copy"><b>{item}</b><small>{dedicated.title==="Games arena"||dedicated.title==="Hot picks"?"Demo game · Open game screen":"Open dedicated "+(dedicated.title==="Sports"?"sport":"section")+" screen"}</small></span><ArrowRight size={15}/></button>)}</div>}</section> : detail ? <section className="ss-detail-view">
          <button className="ss-back" onClick={()=>setDetail(null)}><ChevronLeft size={16}/> Back to events</button>
          <div className="ss-detail-card">
            <div className="ss-detail-meta"><span className="ss-country-identity">{flagFor(detail.country)&&<span className="ss-country-flag"><img src={"https://flagcdn.com/w40/"+flagFor(detail.country)+".png"} alt=""/><b>{detail.country}</b></span>}{flagFor(detail.country)&&<i>·</i>}{detail.league}</span><b className={detail.state==="LIVE"?"is-live":""}>{detail.state==="LIVE"?"LIVE":detail.start}</b></div>
            <div className="ss-detail-score"><div><span className="ss-team-mark">{teamLogoFor(detail,"home")?<img src={teamLogoFor(detail,"home")!} alt={detail.home+" crest"}/>:teamFlagFor(detail,"home")?<img src={"https://flagcdn.com/w40/"+teamFlagFor(detail,"home")+".png"} alt={detail.home+" flag"}/>:<b>{detail.homeCode}</b>}</span><b>{detail.home}</b></div><strong>{detail.score||"VS"}</strong><div><span className="ss-team-mark">{teamLogoFor(detail,"away")?<img src={teamLogoFor(detail,"away")!} alt={detail.away+" crest"}/>:teamFlagFor(detail,"away")?<img src={"https://flagcdn.com/w40/"+teamFlagFor(detail,"away")+".png"} alt={detail.away+" flag"}/>:<b>{detail.awayCode}</b>}</span><b>{detail.away}</b></div></div>
            <div className="ss-detail-sub">{detail.source==="provider"?"Live fixture supplied by API-Sports. Match odds are not included in this free data connection.":"Sample event for interface testing."}</div>
          </div>
          {detail.state==="LIVE"&&<div className="ss-live-centre">
            <div className="ss-live-centre-head"><div><span className="ss-live-dot"/><b>IN-PLAY MATCH CENTRE</b></div><small>SIMULATED EVENT</small></div>
            <div className="ss-live-centre-tabs">{["Commentary","Statistics","Line-ups"].map(t=><button key={t} className={liveDetailTab===t?"active":""} onClick={()=>setLiveDetailTab(t)}>{t}</button>)}</div>
            {liveDetailTab==="Commentary"?<div className="ss-live-empty"><span><Activity size={18}/></span><div><b>Live commentary panel</b><p>Match incidents, goals and referee updates will appear here when the live event feed is connected.</p></div></div>:liveDetailTab==="Statistics"?<div className="ss-live-empty"><span><BarChart3 size={18}/></span><div><b>Match statistics</b><p>Possession, shots, corners and other verified match statistics will populate from the provider feed.</p></div></div>:<div className="ss-live-empty"><span><Ticket size={18}/></span><div><b>Team line-ups</b><p>Confirmed starting line-ups, substitutes and player information will appear here when supplied by the event provider.</p></div></div>}
          </div>}
          <div className="ss-market-tabs">{["Popular","Match result","Goals","Half time","Player markets"].map(t=><button key={t} className={detailTab===t?"active":""} onClick={()=>setDetailTab(t)}>{t}</button>)}</div>
          <div className="ss-market-panel"><div className="ss-market-panel-head"><div><b>{detailTab}</b><small>{detail.source==="provider"?"Odds feed not connected":"Illustrative demo prices"}</small></div><SlidersHorizontal size={17}/></div>{detailMarketOptions.length? <div className="ss-detail-odds">{detailMarketOptions.map(m=><button key={m.id} className={selected.some(p=>p.eventId===detail.id&&p.marketId===m.id)?"picked":""} onClick={()=>choose(detail,m)}><span>{m.name}</span><b>{m.odds.toFixed(2)}</b></button>)}</div>:<div className="ss-no-events">Live match data is connected. Odds and betting markets are not available from this free feed.</div>}</div>
          <div className="ss-market-panel"><div className="ss-market-panel-head"><div><b>More markets</b><small>Market catalogue preview</small></div></div><div className="ss-coming-grid">{["Double chance","Both teams to score","Total goals","Asian handicap"].map(m=><button key={m} onClick={()=>notify("This market will be supplied by the licensed sportsbook API.")}>{m}<ArrowRight size={14}/></button>)}</div></div>
        </section> : view==="My bets" ? <section className="ss-page">
          <div className="ss-page-heading"><div><span className="ss-eyebrow">YOUR ACTIVITY</span><h1>My bets</h1><p>Review your demo selections and their simulated status.</p></div><span className="ss-demo-status"><i/> {history.length} DEMO BETS</span></div>
          <div className="ss-history-tabs">{(["All","Open","Settled"] as const).map(t=><button key={t} className={historyFilter===t?"active":""} onClick={()=>setHistoryFilter(t)}>{t==="All"?"All bets":t}</button>)}</div>
          {visibleHistory.length===0?<div className="ss-empty"><div><Ticket size={23}/></div><b>No bets placed yet</b><p>{history.length===0?"Your demo bet history will appear here when you make a selection.":"There are no "+historyFilter.toLowerCase()+" bets in this view."}</p><button onClick={()=>openView("Overview")}>Explore sports <ArrowRight size={15}/></button></div>:visibleHistory.map(b=><article className="ss-bet-card" key={b.id}><div className="ss-bet-top"><span>BET #{String(b.id).slice(-7)}</span><i>{b.status}</i></div>{b.picks.map(p=><div className="ss-bet-pick" key={p.eventId}><div><b>{p.market}</b><small>{p.event}</small></div><strong>{p.odds.toFixed(2)}</strong></div>)}<div className="ss-bet-foot"><span>Stake <b>{fmt(b.stake)} SC</b></span><span>Potential return <b>{fmt(b.return)} SC</b></span><time>{b.date}</time></div></article>)}
        </section> : view==="Promotions" ? <section className="ss-page">
          <div className="ss-page-heading"><div><span className="ss-eyebrow">SETTA EXTRAS</span><h1>Promotions</h1><p>Explore the reward areas prepared for future provider integration.</p></div></div>
          <div className="ss-promo-grid"><article className="ss-promo-card promo-dark"><span>01 / WELCOME</span><Gift size={25}/><h2>Welcome to Setta</h2><p>Start exploring the sportsbook simulator with your demo balance.</p><button onClick={()=>openView("Overview")}>Explore sports <ArrowRight size={15}/></button></article><article className="ss-promo-card"><span>02 / CHALLENGES</span><Trophy size={25}/><h2>Prediction challenges</h2><p>Challenge formats and leaderboard rewards will be configured in a later stage.</p><button onClick={()=>notify("Challenge rewards are not active in this build.")}>View details <ArrowRight size={15}/></button></article><article className="ss-promo-card"><span>03 / REWARDS</span><Crown size={25}/><h2>Player rewards</h2><p>A dedicated space for future loyalty and activity rewards.</p><button onClick={()=>notify("Rewards are not active in this build.")}>Learn more <ArrowRight size={15}/></button></article></div>
        </section> : view==="Account" ? <section className="ss-page">
          <div className="ss-page-heading"><div><span className="ss-eyebrow">PLAYER PROFILE</span><h1>Demo account</h1><p>Your local simulator profile and virtual credit controls.</p></div><span className="ss-demo-status"><i/> LOCAL DEMO</span></div>
          <div className="ss-account-layout">
            <article className="ss-account-panel ss-account-profile"><span className="ss-avatar ss-avatar-large">DP</span><div><h2>Demo player</h2><p>Setta sportsbook simulator</p><span className="ss-profile-tag">DEMO PROFILE</span></div></article>
            <article className="ss-account-panel"><span className="ss-eyebrow">VIRTUAL WALLET</span><h2>{fmt(balance)} <small>SC</small></h2><p>Available demo credits. These credits have no cash value and cannot be withdrawn.</p><button className="ss-account-action" onClick={()=>{setBalance(100000);setHistory([]);setSelected([]);notify("Demo wallet and local bet history reset.");}}>Reset demo account <ArrowRight size={15}/></button></article>
            <article className="ss-account-panel"><span className="ss-eyebrow">ACTIVITY SUMMARY</span><div className="ss-account-stats"><div><b>{history.length}</b><small>Bets placed</small></div><div><b>{fmt(history.reduce((n,b)=>n+b.stake,0))}</b><small>Credits staked</small></div><div><b>{selected.length}</b><small>Slip selections</small></div></div></article>
            <article className="ss-account-panel"><span className="ss-eyebrow">DATA & PRIVACY</span><h3>Stored on this device</h3><p>This demo saves its virtual balance and bet history in this browser only. It is not a server account and will not sync between devices.</p></article>
          </div>
        </section> : view==="How to play" ? <section className="ss-page">
          <div className="ss-page-heading"><div><span className="ss-eyebrow">QUICK GUIDE</span><h1>How to play</h1><p>A simple guide to exploring the Setta sportsbook simulator.</p></div></div>
          <div className="ss-guide-list">
            {[[ "01","Choose an event","Browse the sports categories, live simulation cards or upcoming sample fixtures."],[ "02","Select an outcome","Choose one or more displayed demo prices. You can add one selection per event."],[ "03","Set your stake","Choose Singles to stake on each selection separately, or Multiple to combine selections."],[ "04","Review your slip","Check the total stake and estimated demo return before placing the simulated bet."],[ "05","Track your activity","Open My bets to review your saved local demo bet history."]].map(([n,t,d])=><article key={n}><b>{n}</b><div><h2>{t}</h2><p>{d}</p></div></article>)}
          </div>
          <div className="ss-data-note"><ShieldCheck size={16}/><p><b>Important.</b> This is a front-end simulator. Fixtures, odds, scores and outcomes are illustrative. No real wager, deposit, withdrawal or cash payout is possible.</p></div>
        </section> : view==="Results" ? <section className="ss-page"><div className="ss-page-heading"><div><span className="ss-eyebrow">EVENT CENTRE</span><h1>Results</h1><p>Completed event results will appear here when a sports data provider is connected.</p></div></div><div className="ss-empty"><div><Trophy size={23}/></div><b>Results are not connected yet</b><p>This screen is ready for verified scores, final results and settled market outcomes from the licensed provider.</p><button onClick={()=>openView("Overview")}>Browse events <ArrowRight size={15}/></button></div></section> : <section className="ss-page">
          <div className="ss-page-heading"><div><span className="ss-eyebrow">SETTA SPORTS / DEMO ENVIRONMENT</span><h1>{view==="Live"?"Live events":view==="Upcoming"?"Upcoming events":view==="Virtual games"?"Virtual games":"Your next match starts here."}</h1><p>{view==="Live"?"A dedicated view for in-play event cards and match centre layouts.":view==="Upcoming"?"Browse scheduled events and explore available demo markets.":view==="Virtual games"?"A separate arena for simulated competitions and virtual event formats.":"A clearer way to discover events, compare markets and build your bet slip."}</p></div><span className="ss-demo-status"><i/> {feedStatus==="live"?"API-SPORTS FIXTURES":"SAMPLE FIXTURES"}</span></div>
          {view==="Overview"&&<div className="ss-hero"><div className="ss-hero-copy"><span className="ss-hero-label"><Sparkles size={14}/> THE SETTA MATCH CENTRE</span><h2>Every fixture.<br/><em>One clear view.</em></h2><p>Explore event cards, compare outcomes and build a demo bet slip in a cleaner sportsbook experience.</p><button onClick={()=>document.getElementById("ss-events")?.scrollIntoView({behavior:"smooth"})}>Explore events <ArrowRight size={16}/></button></div><div className="ss-hero-visual"><div className="ss-visual-ring ring-one"/><div className="ss-visual-ring ring-two"/><div className="ss-visual-core"><Activity size={32}/></div><div className="ss-visual-tag tag-top"><span/> MATCH CENTRE <b>01</b></div><div className="ss-visual-tag tag-bottom">BUILT FOR THE MOMENT <b>SETTA</b></div></div></div>}
          <div className="ss-feature-row"><div><span className="ss-feature-icon"><Activity size={17}/></span><div><b>Live centre</b><small>Dedicated in-play match view</small></div></div><div><span className="ss-feature-icon"><BarChart3 size={17}/></span><div><b>Clear markets</b><small>Quick, readable selections</small></div></div><div><span className="ss-feature-icon"><ShieldCheck size={17}/></span><div><b>Demo only</b><small>No cash deposits or payouts</small></div></div></div>
          <div className="ss-event-toolbar" id="ss-events"><div className="ss-sport-tabs">{sports.map(s=><button key={s} className={sport===s?"active":""} onClick={()=>s==="All sports"?setSport(s):openDedicated("sport",s,"Fixtures, competitions and event details for "+s+".")}><span className={"ss-sport-logo sport-"+s.toLowerCase().replace(/\\s+/g,"-")}>{s==="All sports"?"ALL":sportMark[s]||"SP"}</span>{s}</button>)}</div><label className="ss-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search teams, leagues or sports"/></label></div>
          <div className="ss-section-title"><div><span className="ss-eyebrow">{view==="Live"?"IN-PLAY CENTRE":view==="Upcoming"?"SCHEDULED EVENTS":view==="Virtual games"?"SIMULATED COMPETITIONS":"DISCOVER EVENTS"}</span><h2>{view==="Live"?"Live now":view==="Upcoming"?"Coming up":view==="Virtual games"?"Virtual competitions":"Featured events"} <small>{filtered.length} EVENTS</small></h2></div><button className="ss-filter" onClick={()=>setFilter(v=>v==="All"?"Football":"All")}><Filter size={15}/> {filter==="All"?"Filter":"Football only"}</button></div>
          <div className="ss-tournament-strip"><span>COMPETITIONS</span>{Array.from(new Set(eventList.map(e=>e.league))).map(league=><button key={league} onClick={()=>openDedicated("tournament",league,"Competition centre · "+league)}>{league}<ArrowRight size={13}/></button>)}</div><div className="ss-event-list">{filtered.length===0?<div className="ss-no-events">No sample events match this filter. Try another sport or search.</div>:filtered.map(e=><article className="ss-event-card" key={e.id}>
            <div className="ss-event-meta"><span className="ss-country-identity">{flagFor(e.country)&&<span className="ss-country-flag"><img src={"https://flagcdn.com/w40/"+flagFor(e.country)+".png"} alt=""/><b>{e.country}</b></span>}{flagFor(e.country)&&<i>·</i>}{e.league}</span>{e.state==="LIVE"?<b className="ss-live-badge"><i/> LIVE <em>{e.minute}</em></b>:<b className="ss-start-time"><Clock3 size={13}/>{e.start}</b>}</div>
            <div className="ss-event-main"><div className="ss-teams"><div className="ss-team-row"><span className="ss-team-mark">{teamLogoFor(e,"home")?<img src={teamLogoFor(e,"home")!} alt={e.home+" crest"}/>:teamFlagFor(e,"home")?<img src={"https://flagcdn.com/w40/"+teamFlagFor(e,"home")+".png"} alt={e.home+" flag"}/>:<b>{e.homeCode}</b>}</span><b>{e.home}</b>{e.score&&<strong>{e.score.split(" : ")[0]}</strong>}</div><div className="ss-team-row"><span className="ss-team-mark">{teamLogoFor(e,"away")?<img src={teamLogoFor(e,"away")!} alt={e.away+" crest"}/>:teamFlagFor(e,"away")?<img src={"https://flagcdn.com/w40/"+teamFlagFor(e,"away")+".png"} alt={e.away+" flag"}/>:<b>{e.awayCode}</b>}</span><b>{e.away}</b>{e.score&&<strong>{e.score.split(" : ")[1]}</strong>}</div></div><div className="ss-quick-markets"><div className="ss-market-caption"><span>{e.source==="provider"?"MARKETS":"POPULAR MARKETS"}</span><span>{e.source==="provider"?"ODDS NOT AVAILABLE":"DEMO ODDS"}</span></div>{e.markets.length?<div className="ss-quick-odds">{e.markets.map(m=><button key={m.id} className={selected.some(p=>p.eventId===e.id&&p.marketId===m.id)?"picked":""} onClick={()=>choose(e,m)}><small>{m.name}</small><b>{m.odds.toFixed(2)}</b>{selected.some(p=>p.eventId===e.id&&p.marketId===m.id)&&<Check size={12}/>}</button>)}</div>:<div className="ss-no-events">Fixture loaded. Odds are not included in this free API feed.</div>}</div></div>
            <div className="ss-event-foot"><span><Info size={13}/> {e.source==="provider"?"Live API-Sports fixture":"Sample event · demo data"}</span><button onClick={()=>{setDetail(e);setDetailTab("Popular");}}>View match details <ArrowRight size={14}/></button></div>
          </article>)}</div>
          <div className="ss-data-note"><ShieldCheck size={16}/><p><b>{feedStatus==="live"?"Live fixture feed connected.":"Sample fixture mode."}</b> {feedStatus==="live"?"Football fixtures and live scores are supplied by API-Sports. The free feed does not supply the betting odds shown by a sportsbook, so no live odds are being invented. Other sports and virtual competitions remain illustrative demo data.":"Setta is showing illustrative fixtures because the API-Sports feed is not currently available. Virtual credits and demo bet history remain local to this browser."}</p></div>
        </section>}
      </div>
    </section>
    <aside className={"ss-slip "+(slipOpen?"ss-slip-open":"")}><div className="ss-slip-head"><div><span>YOUR SELECTIONS</span><h2>Bet slip <i>{selected.length}</i></h2></div><button className="ss-slip-close" onClick={()=>setSlipOpen(false)} aria-label="Close bet slip"><X size={18}/></button><button className="ss-clear" onClick={()=>setSelected([])} disabled={!selected.length}>Clear</button></div><div className="ss-slip-type"><button className={betType==="multiple"?"active":""} onClick={()=>setBetType("multiple")}>Multiple</button><button className={betType==="single"?"active":""} onClick={()=>setBetType("single")}>Singles</button></div>
      {selected.length===0?<div className="ss-slip-empty"><div><Ticket size={22}/></div><b>Your slip is empty</b><p>Select an outcome from any event to add it here.</p></div>:<div className="ss-slip-items">{selected.map(p=><article key={p.eventId}><button onClick={()=>setSelected(v=>v.filter(x=>x.eventId!==p.eventId))} aria-label="Remove selection"><X size={13}/></button><div><b>{p.market}</b><small>{p.event}</small></div><strong>{p.odds.toFixed(2)}</strong></article>)}</div>}
      <div className="ss-slip-calc"><label>{betType==="single"?"STAKE PER SELECTION":"STAKE"} <span>Available {fmt(balance)} SC</span></label><div className="ss-stake"><input type="number" min="1" value={stake} onChange={e=>setStake(e.target.value)}/><b>SC</b></div><div className="ss-stake-presets">{[500,1000,2500,5000].map(n=><button key={n} onClick={()=>setStake(String(n))}>{fmt(n)}</button>)}</div>{betType==="single"&&<div className="ss-calc-row"><span>Selections</span><b>{selected.length}</b></div>}
      <div className="ss-calc-row"><span>Total odds</span><b>{betType==="single"?"Varies":totalOdds.toFixed(2)}</b></div><div className="ss-calc-row"><span>Total stake</span><b>{fmt(totalStake)} SC</b></div><div className="ss-calc-row"><span>Potential return</span><b className="ss-return">{fmt(potential)} SC</b></div><button className="ss-place" disabled={!selected.length||stakeAmount<=0||totalStake>balance} onClick={placeBet}>Place demo bet <ArrowRight size={16}/></button><p>Virtual credits only. No real wager is placed.</p></div>
    </aside>
    <button className={"ss-mobile-slip "+(selected.length?"has-selection":"")} onClick={()=>setSlipOpen(true)}><span><Ticket size={17}/> Bet slip <b>{selected.length}</b></span><strong>{selected.length?fmt(totalStake)+" SC stake":"Open slip"}</strong><ArrowRight size={16}/></button>
    <nav className="ss-mobile-nav"><button className={view==="Overview"?"active":""} onClick={()=>openView("Overview")}><Home size={18}/><span>Browse</span></button><button className={dedicated?.title==="Games arena"||dedicated?.kind==="game"?"active":""} onClick={()=>openDedicated("category","Games arena","Browse every Setta demo game in its own dedicated screen.")}><Zap size={18}/><span>Games</span></button><button className={view==="Promotions"?"active":""} onClick={()=>openView("Promotions")}><Gift size={18}/><span>Rewards</span></button><button onClick={()=>openView("Account")}><Wallet size={18}/><span>Wallet</span></button><button className={view==="Account"?"active":""} onClick={()=>openView("Account")}><ShieldCheck size={18}/><span>Profile</span></button></nav>
    <WelcomeWheel open={wheelOpen} onClose={()=>{setWheelOpen(false);try{localStorage.setItem("setta-welcome-wheel-dismissed","1");}catch{}}} onBalance={setBalance}/>
    {toast&&<div className="ss-toast"><Check size={16}/>{toast}</div>}
  </main>;
}
