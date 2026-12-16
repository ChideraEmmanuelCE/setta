"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, Compass, Gamepad2, Home, Moon, Sun, Swords, Trophy, Users, X } from "lucide-react";

const flags = {
  nigeria: "https://flagcdn.com/w80/ng.png",
  uk: "https://flagcdn.com/w80/gb.png",
  ghana: "https://flagcdn.com/w80/gh.png",
  usa: "https://flagcdn.com/w80/us.png",
};

const fixtures = [
  { league: "SETTA COMMUNITY CUP", sport: "FOOTBALL", time: "FEATURED CHALLENGE", home: "Nigeria", away: "United Kingdom", homeFlag: flags.nigeria, awayFlag: flags.uk, score: "VS", label: "Community challenge preview", people: "Creator teams", image: "https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1000&q=85" },
  { league: "SETTA COURT SERIES", sport: "BASKETBALL", time: "UPCOMING CHALLENGE", home: "Lagos", away: "London", homeFlag: flags.nigeria, awayFlag: flags.uk, score: "VS", label: "Creator challenge preview", people: "Open challenge", image: "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1000&q=85" },
  { league: "SETTA TENNIS OPEN", sport: "TENNIS", time: "FEATURED CHALLENGE", home: "Nigeria", away: "Ghana", homeFlag: flags.nigeria, awayFlag: flags.ghana, score: "VS", label: "Community challenge preview", people: "Open challenge", image: "https://images.unsplash.com/photo-1622279457486-62dcc4a431d6?auto=format&fit=crop&w=1000&q=85" },
];

const games = [
  { name: "Lucky Spin", category: "WHEEL GAME", detail: "Spin for a shared XP result", art: "https://images.unsplash.com/photo-1606167668584-78701c57f13d?auto=format&fit=crop&w=900&q=85", tone: "spin-art" },
  { name: "Even or Odd", category: "QUICK PICK", detail: "Call the number before the reveal", art: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=85", tone: "number-art" },
  { name: "Spin the Bottle", category: "SOCIAL GAME", detail: "A random prompt for the group", art: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=900&q=85", tone: "social-art" },
  { name: "Coin Flip", category: "QUICK GAME", detail: "Pick a side before the reveal", art: "https://images.unsplash.com/photo-1604594849809-dfedbc827105?auto=format&fit=crop&w=900&q=85", tone: "coin-art" },
  { name: "Mystery Box", category: "REVEAL GAME", detail: "Choose a box and reveal the result", art: "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=900&q=85", tone: "box-art" },
  { name: "Safe Tiles", category: "PICK & REVEAL", detail: "Make your pick and reveal a tile", art: "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=85", tone: "tiles-art" },
];

const creators = [
  { name: "Amara Okoye", handle: "@amara.oko", image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80", country: "NG", flag: flags.nigeria, xp: "2,840 XP" },
  { name: "Daniel James", handle: "@danjames", image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80", country: "GB", flag: flags.uk, xp: "2,510 XP" },
  { name: "Zara Mensah", handle: "@zaram", image: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=80", country: "GH", flag: flags.ghana, xp: "2,260 XP" },
];

export default function LandingPage() {
  const [showDownload, setShowDownload] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [activeSport, setActiveSport] = useState("All");
  const appStoreUrl = process.env.NEXT_PUBLIC_APP_STORE_URL;
  const playStoreUrl = process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL;
  const openApp = () => setShowDownload(true);
  const visibleFixtures = activeSport === "All" ? fixtures : fixtures.filter(f => f.sport.toLowerCase() === activeSport.toLowerCase());

  return (
    <main className={"setta-app " + theme}>
      <header className="topbar">
        <Link href="/" className="brand" aria-label="Setta home"><span className="brand-symbol">S</span><span>setta</span></Link>
        <nav className="primary-nav" aria-label="Main navigation">
          <button className="nav-current" onClick={() => window.scrollTo({top:0,behavior:"smooth"})}>Home</button>
          <button onClick={openApp}>Sports</button>
          <button onClick={openApp}>Battles</button>
          <button onClick={openApp}>Games</button>
          <button onClick={openApp}>Creators</button>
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
          <button onClick={openApp}><Trophy size={16}/>Sports & challenges</button>
          <button onClick={openApp}><Swords size={16}/>Live battles</button>
          <button onClick={openApp}><Gamepad2 size={16}/>Quick games</button>
          <button onClick={openApp}><Users size={16}/>Creator rankings</button>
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

          <section className="section-block">
            <div className="section-heading"><div><div className="eyebrow">FOLLOW THE ACTION</div><h2>Games & challenges</h2></div><button onClick={openApp}>View all games <ArrowRight size={15} aria-hidden="true"/></button></div>
            <div className="sport-tabs"><span className="live-tab-label">GAME CENTRE</span>{["All","Football","Basketball","Tennis"].map(s => <button key={s} className={activeSport===s?"sport-tab-selected":""} onClick={() => setActiveSport(s)}>{s}</button>)}</div>
            <div className="fixture-list">{visibleFixtures.map((f)=><article className="fixture-card" key={f.league}>
              <div className="fixture-image" style={{backgroundImage:"url('"+f.image+"')"}}><span>{f.sport}</span></div>
              <div className="fixture-main"><div className="fixture-league">{f.league}<span>{f.time}</span></div><div className="fixture-teams"><div className="fixture-team"><img src={f.homeFlag} alt=""/><b>{f.home}</b></div><strong>{f.score}</strong><div className="fixture-team"><img src={f.awayFlag} alt=""/><b>{f.away}</b></div></div><div className="fixture-desc">{f.label}</div></div>
              <button className="fixture-cta" onClick={openApp}>Open <ArrowUpRight size={14} aria-hidden="true"/></button>
            </article>)}</div>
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
            <div className="section-heading"><div><div className="eyebrow">THE PEOPLE SETTING THE PACE</div><h2>Creators to watch</h2></div><button onClick={openApp}>Leaderboard <ArrowRight size={15} aria-hidden="true"/></button></div>
            <div className="creator-grid">{creators.map((c)=><button className="creator-card" key={c.handle} onClick={openApp}><img src={c.image} alt={c.name}/><div className="creator-details"><b>{c.name}</b><small>{c.handle}</small><span><img className="creator-flag" src={c.flag} alt={c.country+" flag"}/>{c.country} · {c.xp}</span></div><strong>SETTA</strong></button>)}</div>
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
