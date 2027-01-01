"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowLeft, ArrowRight, BarChart3, Bell, Check, ChevronDown,
  CircleHelp, Clock3, Flame, Gift, Home, Menu, Minus, Plus, Search, ShieldCheck,
  ShoppingBag, Sparkles, Ticket, Trophy, Wallet, X, Zap, Target, CircleUserRound,
} from "lucide-react";
import "./sports-demo.css";

type Match = {
  id: string; league: string; sport: string; country: string; time: string; status: "LIVE" | "UPCOMING";
  home: string; away: string; homeCode: string; awayCode: string; score?: string;
  markets: { id: string; label: string; odds: number }[];
};
type Pick = { matchId: string; match: string; marketId: string; market: string; odds: number };

const matches: Match[] = [
  { id:"m1", league:"Premier League", sport:"Football", country:"ENGLAND", time:"62'", status:"LIVE", home:"Arsenal", away:"Liverpool", homeCode:"ARS", awayCode:"LIV", score:"2 : 1", markets:[{id:"h",label:"Arsenal",odds:2.12},{id:"d",label:"Draw",odds:3.25},{id:"a",label:"Liverpool",odds:3.4}] },
  { id:"m2", league:"La Liga", sport:"Football", country:"SPAIN", time:"78'", status:"LIVE", home:"Real Madrid", away:"Sevilla", homeCode:"RMA", awayCode:"SEV", score:"1 : 0", markets:[{id:"h",label:"Real Madrid",odds:1.42},{id:"d",label:"Draw",odds:4.3},{id:"a",label:"Sevilla",odds:7.2}] },
  { id:"m3", league:"Serie A", sport:"Football", country:"ITALY", time:"Today, 20:45", status:"UPCOMING", home:"Inter Milan", away:"Juventus", homeCode:"INT", awayCode:"JUV", markets:[{id:"h",label:"Inter Milan",odds:2.05},{id:"d",label:"Draw",odds:3.1},{id:"a",label:"Juventus",odds:3.65}] },
  { id:"m4", league:"UEFA Champions League", sport:"Football", country:"EUROPE", time:"Today, 21:00", status:"UPCOMING", home:"Barcelona", away:"Bayern Munich", homeCode:"BAR", awayCode:"BAY", markets:[{id:"h",label:"Barcelona",odds:2.3},{id:"d",label:"Draw",odds:3.6},{id:"a",label:"Bayern Munich",odds:2.8}] },
  { id:"m5", league:"NBA", sport:"Basketball", country:"USA", time:"Today, 23:30", status:"UPCOMING", home:"Boston Celtics", away:"LA Lakers", homeCode:"BOS", awayCode:"LAL", markets:[{id:"h",label:"Boston Celtics",odds:1.72},{id:"d",label:"Draw",odds:12},{id:"a",label:"LA Lakers",odds:2.15}] },
  { id:"m6", league:"Premier League", sport:"Football", country:"ENGLAND", time:"Tomorrow, 17:30", status:"UPCOMING", home:"Chelsea", away:"Tottenham", homeCode:"CHE", awayCode:"TOT", markets:[{id:"h",label:"Chelsea",odds:2.4},{id:"d",label:"Draw",odds:3.4},{id:"a",label:"Tottenham",odds:2.75}] },\n  { id:"m7", league:"ATP Tour", sport:"Tennis", country:"AUSTRALIA", time:"Today, 18:00", status:"UPCOMING", home:"Jannik Sinner", away:"Carlos Alcaraz", homeCode:"SIN", awayCode:"ALC", markets:[{id:"h",label:"Jannik Sinner",odds:1.88},{id:"d",label:"Retired",odds:15},{id:"a",label:"Carlos Alcaraz",odds:1.95}] },\n  { id:"m8", league:"Setta Virtual League", sport:"Virtual", country:"SETTA ARENA", time:"Next round, 2 min", status:"UPCOMING", home:"City Legends", away:"United Stars", homeCode:"CL", awayCode:"US", markets:[{id:"h",label:"City Legends",odds:2.05},{id:"d",label:"Draw",odds:3.2},{id:"a",label:"United Stars",odds:2.95}] },
];

const sports = ["All sports","Football","Basketball","Tennis","Virtual"];
const navItems = [{label:"Sports",icon:Home},{label:"Live now",icon:Activity},{label:"My bets",icon:Ticket},{label:"Promotions",icon:Gift}];
const money = (n:number) => n.toLocaleString("en-NG",{maximumFractionDigits:2});

export default function SettaSportsDemo() {
  const [balance,setBalance] = useState(100000);
  const [picks,setPicks] = useState<Pick[]>([]);
  const [stake,setStake] = useState("500");
  const [section,setSection] = useState("Sports");
  const [sport,setSport] = useState("All sports");
  const [market,setMarket] = useState("1X2");
  const [search,setSearch] = useState("");
  const [slipOpen,setSlipOpen] = useState(false);
  const [history,setHistory] = useState<{id:number;selections:Pick[];stake:number;return:number;time:string;status:string}[]>([]);
  const [toast,setToast] = useState("");
  const [mobileMenu,setMobileMenu] = useState(false);

  useEffect(()=>{ const saved=window.localStorage.getItem("setta-demo-balance"); if(saved && Number.isFinite(Number(saved))) setBalance(Number(saved)); },[]);
  useEffect(()=>{ window.localStorage.setItem("setta-demo-balance",String(balance)); },[balance]);
  const totalOdds = useMemo(()=>picks.reduce((n,p)=>n*p.odds,1),[picks]);
  const stakeValue = Math.max(0,Number(stake)||0);
  const potential = stakeValue*totalOdds;
  const visible = matches.filter(m=>(sport==="All sports" || m.sport===sport) && (section!=="Live now" || m.status==="LIVE") && (search==="" || (m.home+" "+m.away+" "+m.league).toLowerCase().includes(search.toLowerCase())));
  const notify = (message:string)=>{setToast(message);window.setTimeout(()=>setToast(""),2600);};
  const togglePick = (match:Match, outcome:{id:string;label:string;odds:number})=>{
    const exists=picks.some(p=>p.matchId===match.id);
    if(exists) setPicks(old=>old.filter(p=>p.matchId!==match.id));
    else setPicks(old=>[...old.filter(p=>p.matchId!==match.id),{matchId:match.id,match:match.home+" vs "+match.away,marketId:outcome.id,market:outcome.label,odds:outcome.odds}]);
  };
  const placeBet = ()=>{
    if(!picks.length || stakeValue<=0) return notify("Add a selection and enter a stake first.");
    if(stakeValue>balance) return notify("Not enough demo credits. Add more demo credits to continue.");
    const record={id:Date.now(),selections:[...picks],stake:stakeValue,return:potential,time:new Date().toLocaleString(),status:"Pending demo result"};
    setHistory(old=>[record,...old]);setBalance(old=>old-stakeValue);setPicks([]);setSlipOpen(false);setSection("My bets");notify("Demo bet placed. No money was used.");
  };
  const addCredits=()=>{setBalance(old=>old+50000);notify("50,000 demo credits added to your balance.");};

  return <main className="sd-app">
    <aside className={"sd-sidebar "+(mobileMenu?"sd-sidebar-open":"")}>
      <a className="sd-brand" href="/"><span className="sd-brand-mark">S</span><span>setta<span className="sd-brand-dot">.</span></span></a>
      <div className="sd-demo-tag"><span/> DEMO ARENA</div>
      <div className="sd-side-label">MENU</div>
      <nav className="sd-nav">{navItems.map(item=><button key={item.label} onClick={()=>{setSection(item.label);setMobileMenu(false);}} className={section===item.label?"active":""}><item.icon size={17}/>{item.label}{item.label==="Live now"&&<i className="sd-nav-live"/>}</button>)}</nav>
      <div className="sd-side-label sd-sport-label">SPORTS</div>
      <nav className="sd-nav sd-sport-nav">{["Football","Basketball","Tennis","Virtual"].map((s,i)=><button key={s} onClick={()=>{setSport(s);setSection("Sports");setMobileMenu(false);}} className={sport===s?"active":""}><span className="sd-sport-icon">{["⚽","🏀","🎾","✦"][i]}</span>{s}</button>)}</nav>
      <div className="sd-sidebar-bottom">
        <div className="sd-responsible"><ShieldCheck size={17}/><b>Play responsibly</b><p>This is a simulation using virtual credits only.</p></div>
        <button className="sd-profile" onClick={()=>notify("Profile settings will be available in a later build.")}><span className="sd-avatar">S</span><span><b>Demo player</b><small>Free play account</small></span><ChevronDown size={15}/></button>
      </div>
    </aside>
    {mobileMenu&&<button className="sd-scrim" onClick={()=>setMobileMenu(false)} aria-label="Close menu"/>}
    <section className="sd-main">
      <header className="sd-topbar">
        <button className="sd-menu-btn" onClick={()=>setMobileMenu(true)} aria-label="Open menu"><Menu size={21}/></button>
        <div className="sd-breadcrumb">Setta <span>/</span> <b>{section}</b></div>
        <div className="sd-top-actions"><div className="sd-balance"><span className="sd-coin">S</span><span><small>DEMO BALANCE</small><b>{money(balance)} <i>SC</i></b></span><button onClick={addCredits} aria-label="Add demo credits"><Plus size={16}/></button></div><button className="sd-icon-btn" onClick={()=>notify("You're all caught up.")} aria-label="Notifications"><Bell size={18}/><i/></button></div>
      </header>
      <div className="sd-content">
        <div className="sd-welcome"><div><div className="sd-kicker"><span/> SETTA SPORTS SIMULATOR</div><h1>{section==="My bets"?"Your bet history":section==="Live now"?"Live action. Live energy.":"The game is always on."}</h1><p>{section==="My bets"?"Every demo selection, all in one place.": "Explore the fixtures, make your picks and test your instincts."}</p></div><div className="sd-welcome-actions"><span className="sd-demo-pill"><span/> VIRTUAL CREDITS ONLY</span></div></div>

        {section!=="My bets"&&<div className="sd-hero">
          <div className="sd-hero-copy"><div className="sd-hero-eyebrow"><Flame size={14}/> THE SETTA MATCHDAY</div><h2>Every match.<br/><em>Your call.</em></h2><p>Pick your outcome, build your slip and see how your predictions stack up. All in demo mode.</p><button onClick={()=>{setSection("Sports");document.getElementById("sd-fixtures")?.scrollIntoView({behavior:"smooth"});}}>Explore fixtures <ArrowRight size={16}/></button></div>
          <div className="sd-hero-art"><div className="sd-hero-orbit sd-orbit-a"/><div className="sd-hero-orbit sd-orbit-b"/><div className="sd-ball">⚽</div><div className="sd-hero-stat"><span className="sd-live-dot"/> LIVE MATCHES <b>02</b></div><div className="sd-hero-foot">PICK YOUR SIDE <span>01 / 04</span></div></div>
        </div>}

        {section==="My bets"?<div className="sd-history">
          <div className="sd-section-title"><div><span>YOUR ACTIVITY</span><h2>My demo bets</h2></div><span className="sd-history-count">{history.length} BETS</span></div>
          {history.length===0?<div className="sd-empty"><div><Ticket size={25}/></div><h3>No bets yet</h3><p>Your demo bets will show up here after you place a selection.</p><button onClick={()=>setSection("Sports")}>Browse fixtures <ArrowRight size={15}/></button></div>:history.map(b=><article className="sd-history-card" key={b.id}><div className="sd-history-head"><span>DEMO BET #{String(b.id).slice(-6)}</span><i>{b.status}</i></div>{b.selections.map(p=><div className="sd-history-pick" key={p.matchId}><span>{p.match}<small>{p.market}</small></span><b>{p.odds.toFixed(2)}</b></div>)}<div className="sd-history-foot"><span>Stake <b>{money(b.stake)} SC</b></span><span>Potential return <b>{money(b.return)} SC</b></span><small>{b.time}</small></div></article>)}
        </div>:<>
          <div className="sd-toolbar" id="sd-fixtures"><div className="sd-sport-tabs">{sports.map(s=><button key={s} onClick={()=>setSport(s)} className={sport===s?"selected":""}>{s}</button>)}</div><label className="sd-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search teams or leagues"/></label></div>
          <div className="sd-section-title"><div><span>{section==="Live now"?"HAPPENING RIGHT NOW":"TOP EVENTS"}</span><h2>{section==="Live now"?"Live matches":"Popular fixtures"} <i className="sd-count">{visible.length} EVENTS</i></h2></div><button className="sd-view-all" onClick={()=>{setSection("Live now");setSport("All sports");}}>View live <ArrowRight size={15}/></button></div>
          <div className="sd-match-list">
            {visible.length===0?<div className="sd-no-matches">No demo fixtures match this filter. Try another sport or search.</div>:visible.map(m=><article className="sd-match-card" key={m.id}>
              <div className="sd-match-meta"><span>{m.country} <i>·</i> {m.league}</span>{m.status==="LIVE"?<b className="sd-live-label"><i/> LIVE <em>{m.time}</em></b>:<b className="sd-time"><Clock3 size={12}/>{m.time}</b>}</div>
              <div className="sd-match-body"><div className="sd-teams"><div className="sd-team"><span className={"sd-team-badge badge-"+m.homeCode}>{m.homeCode.slice(0,1)}</span><b>{m.home}</b>{m.score&&<strong>{m.score.split(" : ")[0]}</strong>}</div><div className="sd-team"><span className={"sd-team-badge badge-"+m.awayCode}>{m.awayCode.slice(0,1)}</span><b>{m.away}</b>{m.score&&<strong>{m.score.split(" : ")[1]}</strong>}</div></div>
                <div className="sd-markets"><div className="sd-market-head"><span>1X2</span><span>DEMO ODDS</span></div><div className="sd-odds">{m.markets.map(o=>{const active=picks.some(p=>p.matchId===m.id&&p.marketId===o.id);return <button key={o.id} className={active?"picked":""} onClick={()=>togglePick(m,o)}><small>{o.label}</small><b>{o.odds.toFixed(2)}</b>{active&&<Check size={12}/>}</button>})}</div></div>
              </div>
              <div className="sd-match-bottom"><span><BarChart3 size={13}/> Match winner</span><button onClick={()=>notify("Additional demo markets are coming soon.")}>More markets <ArrowRight size={13}/></button></div>
            </article>)}
          </div>
        </>}
        <div className="sd-footer-note"><ShieldCheck size={15}/><span>Setta Demo Arena is for entertainment and product testing. Credits have no cash value and cannot be purchased, withdrawn or exchanged.</span></div>
      </div>
    </section>

    <aside className={"sd-slip "+(slipOpen?"sd-slip-open":"")}>
      <div className="sd-slip-head"><div><span>YOUR SELECTIONS</span><h3>Bet slip <i>{picks.length}</i></h3></div><button onClick={()=>setSlipOpen(false)} className="sd-slip-close"><X size={18}/></button><button className="sd-clear" onClick={()=>setPicks([])} disabled={!picks.length}>Clear all</button></div>
      <div className="sd-slip-tabs"><button className="active">Single / Multiple</button><button onClick={()=>notify("System bets are coming soon.")}>System</button></div>
      {picks.length===0?<div className="sd-slip-empty"><div><Ticket size={24}/></div><b>Your slip is empty</b><p>Tap an odd in any match to add your first selection.</p></div>:<div className="sd-slip-selections">{picks.map(p=><div className="sd-slip-pick" key={p.matchId}><button onClick={()=>setPicks(old=>old.filter(x=>x.matchId!==p.matchId))} aria-label="Remove selection"><X size={14}/></button><span><b>{p.market}</b><small>{p.match}</small></span><strong>{p.odds.toFixed(2)}</strong></div>)}</div>}
      <div className="sd-slip-bottom"><label className="sd-stake-label">STAKE <span>Available: {money(balance)} SC</span></label><div className="sd-stake-input"><input type="number" min="1" value={stake} onChange={e=>setStake(e.target.value)} aria-label="Stake in demo credits"/><span>SC</span></div><div className="sd-stake-chips">{[500,1000,2500,5000].map(n=><button key={n} onClick={()=>setStake(String(n))}>{money(n)}</button>)}</div><div className="sd-return-row"><span>Total odds</span><b>{totalOdds.toFixed(2)}</b></div><div className="sd-return-row"><span>Potential return</span><b className="sd-potential">{money(potential)} SC</b></div><button className="sd-place-bet" disabled={!picks.length||stakeValue<=0||stakeValue>balance} onClick={placeBet}>Place demo bet <ArrowRight size={16}/></button><p className="sd-slip-disclaimer">Virtual credits only. This does not place a real wager.</p></div>
    </aside>
    <button className={"sd-mobile-slip "+(picks.length?"has-picks":"")} onClick={()=>setSlipOpen(true)}><span><Ticket size={17}/> Bet slip <b>{picks.length}</b></span><strong>{picks.length?totalOdds.toFixed(2)+" odds":"Open slip"}</strong><ArrowRight size={16}/></button>
    <nav className="sd-mobile-nav">{[{label:"Sports",icon:Home},{label:"Live now",icon:Activity},{label:"My bets",icon:Ticket},{label:"Promotions",icon:Gift}].map(item=><button key={item.label} className={section===item.label?"active":""} onClick={()=>setSection(item.label)}><item.icon size={18}/><span>{item.label}</span></button>)}</nav>
    {toast&&<div className="sd-toast"><Check size={16}/>{toast}</div>}
  </main>;
}
