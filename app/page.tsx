"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, CircleDot, Compass, Gamepad2, Home, Moon, Shield, Sun, Swords, Target, Trophy, Users, UserRound, Volleyball, X } from "lucide-react";

const flags = {
  nigeria: "https://flagcdn.com/w80/ng.png",
  uk: "https://flagcdn.com/w80/gb.png",
  ghana: "https://flagcdn.com/w80/gh.png",
  usa: "https://flagcdn.com/w80/us.png",
  southAfrica: "https://flagcdn.com/w80/za.png", brazil: "https://flagcdn.com/w80/br.png", argentina: "https://flagcdn.com/w80/ar.png",
  france: "https://flagcdn.com/w80/fr.png", germany: "https://flagcdn.com/w80/de.png", spain: "https://flagcdn.com/w80/es.png", portugal: "https://flagcdn.com/w80/pt.png",
  japan: "https://flagcdn.com/w80/jp.png", korea: "https://flagcdn.com/w80/kr.png", canada: "https://flagcdn.com/w80/ca.png",
  senegal: "https://flagcdn.com/w80/sn.png", morocco: "https://flagcdn.com/w80/ma.png", italy: "https://flagcdn.com/w80/it.png", netherlands: "https://flagcdn.com/w80/nl.png",
  australia: "https://flagcdn.com/w80/au.png", newZealand: "https://flagcdn.com/w80/nz.png",
};

const sportCategories = [
{name:"Football",key:"FOOTBALL",image:"https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=700&q=85",Icon:Trophy,markets:["1X2","1X","X2","12","1 or 2","Draw no bet","Over 0.5 goals","Over 1.5 goals","Over 2.5 goals","Under 2.5 goals","Both teams to score","Half-time result","Half-time/full-time","Asian handicap","European handicap","Correct score","Team to score first","Total corners","Total cards","Win either half"]},
{name:"Basketball",key:"BASKETBALL",image:"https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=700&q=85",Icon:Activity,markets:["Match winner","Point spread","Total points","1st half winner","2nd half winner","Quarter winner","Team totals","Winning margin","Race to 10","Race to 20","Player points","Player rebounds","Player assists","Three-pointers made","Half-time/full-time","Overtime yes/no"]},
{name:"Tennis",key:"TENNIS",image:"https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?auto=format&fit=crop&w=700&q=85",Icon:Target,markets:["Match winner","Set winner","Total sets","Set handicap","Game handicap","Total games","Correct score","1st set winner","2nd set winner","Tie-break yes/no","Straight sets","Total games odd/even","Player to win a set","Winning margin","First break"]},
{name:"Boxing",key:"BOXING",image:"https://images.unsplash.com/photo-1549719386-74dfcbf7dbed?auto=format&fit=crop&w=700&q=85",Icon:Shield,markets:["Fight winner","Method of victory","Goes the distance","Total rounds","Round of finish","Knockdown yes/no","Points decision","Draw yes/no","Early or late finish","Champion retains","Winner by KO/TKO","Winner by decision","Winner by submission","Fight to start round 3","Total knockdowns"]},
{name:"MMA",key:"MMA",image:"https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=700&q=85",Icon:Swords,markets:["Fight winner","Method of victory","Goes the distance","Total rounds","Round of finish","Decision yes/no","Submission yes/no","Knockout yes/no","Main event winner","Title changes hands","Winner by points","Fight ends in round","Total takedowns","First fighter to score","Title fight distance"]},
{name:"Cricket",key:"CRICKET",image:"https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=700&q=85",Icon:CircleDot,markets:["Match winner","Top batter","Top bowler","Total runs","1st innings winner","2nd innings winner","Total wickets","Most sixes","Powerplay runs","Toss winner","Winning margin","Highest opening partnership","Team total runs","Player total runs","Method of dismissal"]},
{name:"Rugby",key:"RUGBY",image:"https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=700&q=85",Icon:Shield,markets:["Match winner","Handicap","Total points","1st half winner","2nd half winner","Winning margin","First try","Team to score first","Total tries","Draw yes/no","Half-time result","Team to score first half","Total conversions","Total penalties","Winning margin band"]},
{name:"Volleyball",key:"VOLLEYBALL",image:"https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=700&q=85",Icon:Volleyball,markets:["Match winner","Set winner","Total sets","Set handicap","Total points","1st set winner","Correct score","Race to 15","Race to 25","Straight sets","2nd set winner","Total points odd/even","Winning margin","Team to win a set","First team to 10"]},
{name:"Table Tennis",key:"TABLE TENNIS",image:"https://images.unsplash.com/photo-1611251135345-18c56206b863?auto=format&fit=crop&w=700&q=85",Icon:CircleDot,markets:["Match winner","Game winner","Total games","Game handicap","1st game winner","Correct score","Race to 5","Race to 11","Straight games","Total points","2nd game winner","Total points odd/even","Winning margin","First to 3 games","Player to win a game"]},
{name:"Baseball",key:"BASEBALL",image:"https://images.unsplash.com/photo-1508344928928-7165b0d6c4c5?auto=format&fit=crop&w=700&q=85",Icon:CircleDot,markets:["Match winner","Run line","Total runs","1st 5 innings","Team total","First team to score","Winning margin","Total home runs","Extra innings yes/no","Correct score","1st inning result","Total strikeouts","Player home run","Most hits","Winning team by runs"]}];
const matchupPool=[["Nigeria","United Kingdom",flags.nigeria,flags.uk],["Ghana","South Africa",flags.ghana,flags.southAfrica],["Brazil","Argentina",flags.brazil,flags.argentina],["France","Germany",flags.france,flags.germany],["Spain","Portugal",flags.spain,flags.portugal],["Japan","South Korea",flags.japan,flags.korea],["Canada","United States",flags.canada,flags.usa],["Senegal","Morocco",flags.senegal,flags.morocco],["Italy","Netherlands",flags.italy,flags.netherlands],["Australia","New Zealand",flags.australia,flags.newZealand]];
const games = [
  { name: "Even or Odd", category: "QUICK PICK", detail: "Choose a side. Reveal the number.", art: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=85", tone: "number-art" },
  { name: "Spin the Bottle", category: "SOCIAL GAME", detail: "Bring the room together with a random prompt.", art: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=900&q=85", tone: "social-art" },
  { name: "Lucky Spin", category: "WHEEL GAME", detail: "Spin for a progression XP result.", art: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?auto=format&fit=crop&w=900&q=85", tone: "spin-art" },
];

type CreatorPreview = {
  username: string;
  displayName: string;
  category: string;
  location: string | null;
  image: string | null;
  followerCount: number;
};
type BattlePreview = {
  id: string;
  inviteCode: string;
  title: string;
  game: string;
  format: string;
  status: string;
  createdAt: string;
  hostName: string;
  participantCount: number;
  capacity: number;
};

export default function LandingPage() {
  const [showDownload, setShowDownload] = useState(false);
  const [creatorProfiles, setCreatorProfiles] = useState<CreatorPreview[]>([]);
  const [creatorLoading, setCreatorLoading] = useState(true);
  const [openBattles, setOpenBattles] = useState<BattlePreview[]>([]);
  const [battleLoading, setBattleLoading] = useState(true);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [activeSport, setActiveSport] = useState("FOOTBALL");
  const [showAllFixtures, setShowAllFixtures] = useState(false);
  const [selectedMarket, setSelectedMarket] = useState("All");
  const appStoreUrl = process.env.NEXT_PUBLIC_APP_STORE_URL;
  const playStoreUrl = process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL;
  const openApp = () => setShowDownload(true);
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/creators/discover?limit=6", { cache: "no-store" }).then(async (response) => { const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Creator discovery unavailable"); return payload; }),
      fetch("/api/battles", { cache: "no-store" }).then(async (response) => { const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Battle discovery unavailable"); return payload; }),
    ]).then(([creatorPayload, battlePayload]) => {
      if (!active) return;
      setCreatorProfiles(Array.isArray(creatorPayload.creators) ? creatorPayload.creators : []);
      setOpenBattles(Array.isArray(battlePayload.battles) ? battlePayload.battles.slice(0, 4) : []);
    }).catch(() => {
      if (active) { setCreatorProfiles([]); setOpenBattles([]); }
    }).finally(() => {
      if (active) { setCreatorLoading(false); setBattleLoading(false); }
    });
    return () => { active = false; };
  }, []);
  const visibleFixtures = fixtures.filter(f => f.sport === activeSport).slice(0, showAllFixtures ? 10 : 4);
  const activeCategory = sportCategories.find(s => s.key === activeSport) || sportCategories[0];

  return (
    <main className={"setta-app " + theme}>
      <header className="topbar">
        <Link href="/" className="brand" aria-label="Setta home"><span className="brand-symbol">S</span><span>setta</span></Link>
        <nav className="primary-nav" aria-label="Main navigation">
          <button className="nav-current" onClick={() => window.scrollTo({top:0,behavior:"smooth"})}>Home</button>
          <button onClick={() => document.getElementById("battles")?.scrollIntoView({behavior:"smooth"})}>Battles</button>
          <button onClick={() => document.getElementById("battles")?.scrollIntoView({behavior:"smooth"})}>Battles</button>
          <button onClick={() => document.getElementById("games")?.scrollIntoView({behavior:"smooth"})}>Games</button>
          <button onClick={() => document.getElementById("creators")?.scrollIntoView({behavior:"smooth"})}>Creators</button>
        </nav>
        <div className="top-actions">
          <button className="mode-switch" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle colour theme">{theme === "dark" ? <Moon size={15} strokeWidth={1.8}/> : <Sun size={15} strokeWidth={1.8}/> }{theme === "dark" ? "Dark" : "Light"}</button>
          <button className="login-link" onClick={openApp}>Log in</button>
          <button className="join-button" onClick={openApp}>Get the app</button>
        </div>
        <button className="mobile-theme-switch" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle colour theme">{theme === "dark" ? <Sun size={16}/> : <Moon size={16}/>}</button><button className="mobile-get-app" onClick={openApp}>Get app</button>
      </header>

      <div className="ticker"><span className="ticker-mark">SETTA</span><span className="ticker-sep"/> Social competition, made simple <span className="ticker-spacer"/><span className="ticker-note">PLAY TOGETHER · EARN XP · BUILD YOUR RECORD</span></div>

      <div className="app-shell">
        <aside className="side-nav">
          <div className="side-label">DISCOVER</div>
          <button className="side-active" onClick={() => window.scrollTo({top:0,behavior:"smooth"})}><Home size={16}/>For you</button>
          <button onClick={() => document.getElementById("battles")?.scrollIntoView({behavior:"smooth"})}><Trophy size={16}/>Open battles</button>
          <button onClick={() => document.getElementById("battles")?.scrollIntoView({behavior:"smooth"})}><Swords size={16}/>Battle arena</button>
          <button onClick={() => document.getElementById("games")?.scrollIntoView({behavior:"smooth"})}><Gamepad2 size={16}/>Quick games</button>
          <button onClick={() => document.getElementById("creators")?.scrollIntoView({behavior:"smooth"})}><Users size={16}/>Players & creators</button>
          <div className="side-rule"/>
          <div className="side-label">YOUR SETTA</div>
          <button onClick={openApp}><Activity size={16}/>My activity</button>
          <button onClick={openApp}><Compass size={16}/>Following</button>
          <div className="side-download">
            <div className="side-download-title">The game starts in the app.</div>
            <p>Join a challenge, play with friends and keep your progress.</p>
            <button onClick={openApp}>Download Setta <ArrowUpRight size={15} aria-hidden="true"/></button>
          </div>
          <div className="side-legal">18+ where applicable · Play responsibly</div>
        </aside>

        <section className="content-column">
          <div className="welcome-row">
            <div><div className="eyebrow">WELCOME TO SETTA</div><h1>Find your <span>game.</span></h1><p>Sports energy. Creator battles. Quick games. All in one place.</p></div>
            <div className="welcome-actions"><button onClick={openApp}>Explore in the app <ArrowUpRight size={15} aria-hidden="true"/></button></div>
          </div>

          <section className="hero-feature">
            <div className="hero-photo" style={{backgroundImage:"linear-gradient(90deg,rgba(8,9,11,.94) 0%,rgba(8,9,11,.72) 42%,rgba(8,9,11,.06) 100%),url('https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1600&q=90')"}}/>
            <div className="hero-copy"><div className="hero-kicker"><span className="red-pin"/> SETTA GAME CENTRE</div><h2>FIND YOUR<br/><span>NEXT GAME.</span></h2><p>Discover featured challenges, explore creator battles and see what is coming up across Setta.</p>
              <div className="hero-live-meta">GAME CENTRE <span className="hero-meta-divider"/> SPORTS · BATTLES · QUICK GAMES</div>
              <button onClick={openApp} className="hero-button">Explore games <ArrowUpRight size={15} aria-hidden="true"/></button>
            </div>
            <div className="hero-tag">YOUR GAME. YOUR COMMUNITY. <span>SETTA</span></div>
          </section>

          <section className="section-block sports-lobby">
<div className="section-heading"><div><div className="eyebrow">PICK YOUR SPORT</div><h2>Sports & challenges</h2></div><button onClick={openApp}>Open full game centre <ArrowRight size={15} aria-hidden="true"/></button></div>
<div className="sport-category-grid">{sportCategories.map(s=><button key={s.key} className={"sport-category "+(activeSport===s.key?"sport-category-active":"")} onClick={()=>{setActiveSport(s.key);setShowAllFixtures(false);setSelectedMarket("All")}}><span className="sport-category-image" style={{backgroundImage:"linear-gradient(0deg,rgba(0,0,0,.78),rgba(0,0,0,.12)),url('"+s.image+"')"}}/><span className="sport-category-copy"><s.Icon size={15}/><b>{s.name}</b><small>10 matchups</small></span></button>)}</div>
<div className="sport-board-heading"><div><span className="eyebrow">SETTA COMMUNITY SERIES</span><h3>{activeCategory.name} challenges</h3><p>Explore sample matchups and choose a prediction format to try in the app.</p></div><span className="preview-count">10 PREVIEWS</span></div>
<div className="market-scroll" aria-label="Challenge formats"><button className={selectedMarket==="All"?"market-active":""} onClick={()=>setSelectedMarket("All")}>All formats</button>{activeCategory.markets.map(m=><button key={m} className={selectedMarket===m?"market-active":""} onClick={()=>setSelectedMarket(m)}>{m}</button>)}</div>
<div className="fixture-list">{visibleFixtures.map(f=><article className="fixture-card" key={f.id}><div className="fixture-image" style={{backgroundImage:"url('"+f.image+"')"}}><span>{activeCategory.name.toUpperCase()}</span></div><div className="fixture-main"><div className="fixture-league">{f.league}<span>{f.time}</span>{f.status === "LIVE" && <span className="fixture-live-badge"><i className="live-indicator" aria-hidden="true"/>LIVE NOW</span>}</div><div className="fixture-teams"><div className="fixture-team"><img src={f.homeFlag} alt=""/><b>{f.home}</b></div><strong>{f.score}</strong><div className="fixture-team"><img src={f.awayFlag} alt=""/><b>{f.away}</b></div></div><div className="fixture-desc">{f.label}</div><div className="fixture-markets">{(selectedMarket==="All"?f.markets.slice(0,4):[selectedMarket]).map(m=><span key={m}>{m}</span>)}</div></div><button className="fixture-cta" onClick={openApp}>View <ArrowUpRight size={14}/></button></article>)}</div>
<div className="fixture-more"><span>Showing {visibleFixtures.length} of 10 {activeCategory.name.toLowerCase()} matchups</span><button onClick={()=>setShowAllFixtures(!showAllFixtures)}>{showAllFixtures?"Show less":"See more"} <ArrowRight size={14}/></button></div>{showAllFixtures && <div className="sport-app-prompt"><div><span className="eyebrow">THE FULL SETTA EXPERIENCE</span><h4>More matches. More ways to play.</h4><p>Open the Setta app to join community challenges, follow creators and track your XP progress.</p></div><button onClick={openApp}>Get the app <ArrowUpRight size={15}/></button></div>}
<p className="sports-disclaimer">Illustrative community matchups and prediction formats, not live fixtures or bookmaker odds. Setta challenges use progression-only XP with no cash value.</p>
</section>
<section className="section-block">
            <div className="section-heading"><div><div className="eyebrow">FAST. SOCIAL. FUN.</div><h2>Quick games</h2></div><button onClick={openApp}>Game library <ArrowRight size={15} aria-hidden="true"/></button></div>
            <div className="game-grid">{games.map(g=><button className="game-card" key={g.name} onClick={openApp}><div className="game-art" style={{backgroundImage:"linear-gradient(0deg,rgba(0,0,0,.74),transparent 72%),url('"+g.art+"')"}}><span>{g.category}</span></div><div className="game-info"><b>{g.name}</b><small>{g.detail}</small><span>Play in app <ArrowUpRight size={14} aria-hidden="true"/></span></div></button>)}</div>
          </section>

          <section className="section-block battle-section">
            <div className="section-heading"><div><div className="eyebrow">COMMUNITY COMPETITION</div><h2>Creator battles</h2></div><button onClick={openApp}>See battles <ArrowRight size={15} aria-hidden="true"/></button></div>
            <div className="battle-feature">
              <div className="battle-photo" style={{backgroundImage:"url('https://images.unsplash.com/photo-1521412644187-c49fa049e84d?auto=format&fit=crop&w=1000&q=85')"}}/>
              <div className="battle-content"><span className="battle-label">COMMUNITY MATCHUP</span><h3>Bring your people.<br/>Back your side.</h3><p>Create a battle, invite your community and compete together.</p><button onClick={openApp}>Start a battle <ArrowUpRight size={15} aria-hidden="true"/></button></div>
              <div className="battle-number">S / 02</div>
            </div>
          </section>

          <section className="section-block creators-section">
            <div className="section-heading"><div><div className="eyebrow">MEET THE COMMUNITY</div><h2>Players & creators</h2><p className="creator-section-intro">Discover the people behind the challenges, follow their progress and find your next opponent.</p></div><button onClick={openApp}>View leaderboard <ArrowRight size={15} aria-hidden="true"/></button></div>
            <div className="creator-preview-note"><span className="creator-note-dot"/><span>PLAYER SPOTLIGHT</span><small>Preview profiles · sample stats</small></div>
            <div className="creator-grid">{creators.map((c)=><article className="creator-card" key={c.handle}>
              <button className="creator-profile-open" onClick={openApp} aria-label={"Open "+c.name+"'s profile"}>
                <div className="creator-cover"><img src={c.image} alt={c.name}/><span className="creator-rank">RANK #{c.rank}</span><span className="creator-country"><img src={c.flag} alt={c.country+" flag"}/>{c.country}</span></div>
                <div className="creator-details"><div className="creator-name-line"><b>{c.name}</b><span className="creator-xp">{c.xp} XP</span></div><small>{c.handle}</small><span className="creator-specialty">{c.specialty}</span>
                  <div className="creator-stats"><span><b>{c.wins}</b><small>WINS</small></span><span><b>{c.battles}</b><small>BATTLES</small></span><span><b>{c.supporters}</b><small>SUPPORTERS</small></span></div>
                </div>
              </button>
              <div className="creator-card-actions"><span><Trophy size={12}/> COMMUNITY RANKING</span><button onClick={openApp}>View profile <ArrowUpRight size={13}/></button></div>
            </article>)}</div>
          </section>
          <footer className="page-footer"><Link href="/" className="brand"><span className="brand-symbol">S</span><span>setta</span></Link><span>SPORTS. GAMES. COMMUNITY.</span><div><button onClick={openApp}>About</button><button onClick={openApp}>Help</button><button onClick={openApp}>Guidelines</button></div><small>© 2026 Setta</small></footer>
        </section>

        <aside className="right-column">
          <div className="right-download"><div className="eyebrow">YOUR NEXT MOVE</div><h3>Take Setta<br/>with you.</h3><p>Get the app to join challenges and play every game.</p><button onClick={openApp}>Download app <ArrowUpRight size={15} aria-hidden="true"/></button></div>
          <div className="right-block"><div className="eyebrow">POPULAR RIGHT NOW</div><h3>Explore Setta</h3><button onClick={openApp}><span className="rank-num">01</span><span><b>Football</b><small>Community challenges</small></span><ArrowUpRight size={14} aria-hidden="true"/></button><button onClick={openApp}><span className="rank-num">02</span><span><b>Basketball</b><small>Head-to-head games</small></span><ArrowUpRight size={14} aria-hidden="true"/></button><button onClick={openApp}><span className="rank-num">03</span><span><b>Lucky Spin</b><small>Quick game</small></span><ArrowUpRight size={14} aria-hidden="true"/></button></div>
          <div className="right-safety"><b>Play for the experience.</b><p>Setta XP is for progression only. It has no cash value and cannot be withdrawn.</p></div>
        </aside>
      </div>

      {showDownload && <div className="app-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="app-modal-title" onMouseDown={e=>{if(e.target===e.currentTarget)setShowDownload(false)}}><div className="app-modal"><button className="modal-x" onClick={()=>setShowDownload(false)} aria-label="Close"><X size={18}/></button><div className="modal-brand">S</div><div className="eyebrow">CONTINUE IN SETTA</div><h2 id="app-modal-title">Ready to get in the game?</h2><p>The website is your preview of Setta. Download the mobile app to join creator battles, play quick games and save your progress.</p><div className="store-actions">{appStoreUrl?<a href={appStoreUrl}>Download on the App Store <ArrowUpRight size={15} aria-hidden="true"/></a>:<button disabled>App Store · Coming soon</button>}{playStoreUrl?<a href={playStoreUrl}>Get it on Google Play <ArrowUpRight size={15} aria-hidden="true"/></a>:<button disabled>Google Play · Coming soon</button>}</div><small>Setta points are non-cash experience points. No real-money wagering or cash payouts.</small></div></div>}
    </main>
  );
}
