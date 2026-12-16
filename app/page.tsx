"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Bell, ChevronRight, CircleHelp, Download, Gamepad2, Headphones, Home, Menu, Play, Radio, Search, ShieldCheck, Sparkles, Swords, Trophy, Users, X, Zap } from "lucide-react";

const appStoreUrl = process.env.NEXT_PUBLIC_APP_STORE_URL;
const playStoreUrl = process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL;

const categories = [
  { label: "For you", icon: Home }, { label: "Live now", icon: Radio },
  { label: "Battles", icon: Swords }, { label: "Quick games", icon: Gamepad2 },
  { label: "Creators", icon: Users }, { label: "Leaderboard", icon: Trophy },
];
const battles = [
  { id: "01", status: "LIVE", title: "The Creator Face-off", format: "Community battle", left: "Mira V.", right: "Kenny J.", leftScore: "8,420", rightScore: "6,980", viewers: "2.4K", tone: "violet" },
  { id: "02", status: "STARTING SOON", title: "North vs South", format: "Team challenge", left: "Team North", right: "Team South", leftScore: "4,120", rightScore: "3,860", viewers: "860", tone: "amber" },
];
const games = [
  { name: "Even or Odd", type: "QUICK PICK", description: "Make your call. See the result.", icon: Zap, tone: "game-lime" },
  { name: "Lucky Spin", type: "SPIN", description: "One spin. A fresh result.", icon: Sparkles, tone: "game-purple" },
  { name: "Spin the Bottle", type: "SOCIAL", description: "A prompt for your whole circle.", icon: Users, tone: "game-orange" },
];
const creators = [
  { name: "Mira V.", handle: "@miravibes", initials: "MV", points: "12.8K XP", color: "creator-a" },
  { name: "Kenny J.", handle: "@kennyj", initials: "KJ", points: "10.4K XP", color: "creator-b" },
  { name: "Tomi A.", handle: "@tomi_ace", initials: "TA", points: "9.7K XP", color: "creator-c" },
];

export default function LandingPage() {
  const [showDownload, setShowDownload] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState("For you");
  const openApp = () => { setMenuOpen(false); setShowDownload(true); };

  return (
    <main className="setta-site">
      <header className="site-header">
        <Link href="/" className="site-logo" aria-label="Setta home"><span className="site-logo-mark">S</span><span>setta<span className="logo-period">.</span></span></Link>
        <nav className="header-nav" aria-label="Main navigation">
          <button className="header-nav-active" onClick={() => setActiveCategory("For you")}>Discover</button>
          <button onClick={() => { setActiveCategory("Live now"); openApp(); }}>Live</button>
          <button onClick={() => { setActiveCategory("Battles"); openApp(); }}>Battles</button>
          <button onClick={() => { setActiveCategory("Quick games"); openApp(); }}>Games</button>
        </nav>
        <div className="header-actions">
          <button className="header-icon" aria-label="Search Setta" onClick={openApp}><Search size={18}/></button>
          <button className="header-icon" aria-label="Notifications" onClick={openApp}><Bell size={18}/></button>
          <button className="header-download" onClick={openApp}><Download size={15}/> Get the app</button>
        </div>
        <button className="mobile-menu-button" aria-label="Open menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
      </header>
      {menuOpen && <div className="mobile-menu">
        {categories.map(({label, icon: Icon}) => <button key={label} onClick={() => { setActiveCategory(label); openApp(); }}><Icon size={17}/>{label}<ChevronRight size={15}/></button>)}
        <button className="mobile-menu-download" onClick={openApp}><Download size={16}/> Get the Setta app</button>
      </div>}
      <div className="market-strip"><div className="market-strip-inner">
        <span className="strip-live"><i/> SETTA LIVE</span><span className="strip-divider"/>
        <span>Creator battles</span><span className="strip-dot">/</span><span>Quick games</span><span className="strip-dot">/</span><span>Play together</span>
        <span className="strip-right">A SOCIAL PLAY PLATFORM <ArrowUpRight size={12}/></span>
      </div></div>

      <div className="site-layout">
        <aside className="left-rail">
          <div className="rail-section-label">EXPLORE SETTA</div>
          {categories.map(({label, icon: Icon}) => <button key={label} className={activeCategory === label ? "rail-link rail-link-active" : "rail-link"} onClick={() => { setActiveCategory(label); if (label !== "For you") openApp(); }}>
            <Icon size={18}/><span>{label}</span>{label === "Live now" && <i className="rail-live-dot"/>}
          </button>)}
          <div className="rail-divider"/>
          <div className="rail-section-label">YOUR EXPERIENCE</div>
          <button className="rail-link" onClick={openApp}><Trophy size={18}/><span>My progress</span></button>
          <button className="rail-link" onClick={openApp}><Users size={18}/><span>Following</span></button>
          <div className="rail-promo"><div className="rail-promo-icon"><Download size={17}/></div><strong>Setta goes with you.</strong><p>Get the full experience on mobile.</p><button onClick={openApp}>Get the app <ArrowRight size={14}/></button></div>
          <div className="rail-foot"><ShieldCheck size={14}/> Play responsibly</div>
        </aside>

        <section className="main-feed">
          <div className="feed-heading">
            <div><div className="section-overline">YOUR DAILY LINE-UP</div><h1>Discover <span>Setta</span></h1><p>Find a game. Back your people. Be part of the moment.</p></div>
            <button className="feed-date" onClick={openApp}>THURSDAY, 16 DEC <ChevronRight size={14}/></button>
          </div>
          <section className="feature-match">
            <div className="feature-copy">
              <div className="feature-topline"><span className="live-pill"><i/> LIVE NOW</span><span className="feature-category">FEATURED CREATOR BATTLE</span></div>
              <h2>THE CREATOR<br/><em>FACE-OFF</em></h2>
              <p>Two creators. Two communities. One live moment. Join the action on Setta.</p>
              <div className="feature-meta"><span><Users size={14}/> 2,400 watching</span><span><Radio size={14}/> Community battle</span></div>
              <button className="feature-cta" onClick={openApp}>Open in the app <ArrowUpRight size={16}/></button>
            </div>
            <div className="feature-scoreboard">
              <div className="scoreboard-head"><span>LIVE SCORE</span><span className="scoreboard-round">ROUND 04 / 06</span></div>
              <div className="scoreboard-players">
                <div className="score-player"><div className="score-avatar score-avatar-one">MV</div><b>Mira V.</b><small>TEAM NORTH</small><strong>8,420</strong></div>
                <div className="score-vs">VS</div>
                <div className="score-player"><div className="score-avatar score-avatar-two">KJ</div><b>Kenny J.</b><small>TEAM SOUTH</small><strong>6,980</strong></div>
              </div>
              <div className="score-progress"><span/></div><div className="scoreboard-foot"><span>NORTH LEADING</span><span>LIVE MATCH</span></div><div className="scoreboard-watermark">S</div>
            </div>
          </section>

          <section className="feed-section">
            <div className="feed-section-head"><div><div className="section-overline">HAPPENING RIGHT NOW</div><h2>Live battles <span className="live-count-badge">2 LIVE</span></h2></div><button className="view-all" onClick={openApp}>View all <ArrowRight size={14}/></button></div>
            <div className="battle-list">{battles.map((battle) => <article className="battle-row" key={battle.id}>
              <div className="battle-row-status"><span className={battle.status === "LIVE" ? "status-live" : "status-soon"}>{battle.status === "LIVE" && <i/>}{battle.status}</span><small>{battle.format}</small></div>
              <div className="battle-row-title"><strong>{battle.title}</strong><span>{battle.viewers} watching</span></div>
              <div className="battle-row-contestants">
                <div className="contestant"><span className={"contestant-avatar " + battle.tone + "-one"}>{battle.left.split(" ").map(x=>x[0]).join("").slice(0,2)}</span><b>{battle.left}</b><strong>{battle.leftScore}</strong></div>
                <span className="contestant-vs">VS</span>
                <div className="contestant contestant-right"><span className={"contestant-avatar " + battle.tone + "-two"}>{battle.right.split(" ").map(x=>x[0]).join("").slice(0,2)}</span><b>{battle.right}</b><strong>{battle.rightScore}</strong></div>
              </div>
              <div className="battle-row-action"><button onClick={openApp}>Join <ArrowUpRight size={14}/></button></div>
            </article>)}</div>
          </section>

          <section className="feed-section games-section">
            <div className="feed-section-head"><div><div className="section-overline">MADE FOR QUICK MOMENTS</div><h2>Quick games</h2></div><button className="view-all" onClick={openApp}>All games <ArrowRight size={14}/></button></div>
            <div className="quick-game-grid">{games.map(({name,type,description,icon:Icon,tone}) => <button className="quick-game-card" key={name} onClick={openApp}>
              <span className={"quick-game-icon " + tone}><Icon size={22}/></span><span className="quick-game-type">{type}</span><strong>{name}</strong><small>{description}</small><span className="quick-game-play"><Play size={13} fill="currentColor"/> Play in app</span>
            </button>)}</div>
            <p className="game-note">Games use non-cash experience points. No deposits, cash wagering or cash payouts.</p>
          </section>

          <section className="download-banner">
            <div className="download-banner-mark">S</div><div><span className="section-overline">THE FULL SETTA EXPERIENCE</span><h2>Take the action with you.</h2><p>Join battles, play quick games and keep up with your community in the Setta app.</p></div>
            <button onClick={openApp}>Get the app <ArrowUpRight size={16}/></button>
          </section>
        </section>

        <aside className="right-rail">
          <div className="right-panel"><div className="right-panel-head"><div><div className="section-overline">COMMUNITY PULSE</div><h3>Top creators</h3></div><button aria-label="See creators" onClick={openApp}><ArrowUpRight size={16}/></button></div>
            <div className="creator-list">{creators.map((creator,index)=><button className="creator-row" key={creator.handle} onClick={openApp}>
              <span className={"creator-avatar " + creator.color}>{creator.initials}</span><span className="creator-info"><b>{creator.name}</b><small>{creator.handle}</small></span><span className="creator-rank">#{index+1}</span><small className="creator-points">{creator.points}</small>
            </button>)}</div><button className="right-panel-link" onClick={openApp}>Open leaderboard <ArrowRight size={14}/></button>
          </div>
          <div className="right-panel app-panel"><div className="app-panel-icon"><Download size={19}/></div><div className="section-overline">BUILT FOR MOBILE</div><h3>More than a preview.</h3><p>The Setta app is where you join battles, play games and connect with creators.</p><button onClick={openApp}>Get Setta <ArrowUpRight size={15}/></button></div>
          <div className="right-safety"><ShieldCheck size={16}/><span><b>Play for the experience.</b><small>Setta points are for progression only. They have no cash value.</small></span></div>
          <div className="right-help"><button onClick={openApp}><CircleHelp size={14}/> Help centre</button><button onClick={openApp}><Headphones size={14}/> Support</button></div>
        </aside>
      </div>

      <footer className="site-footer"><Link href="/" className="site-logo"><span className="site-logo-mark">S</span><span>setta<span className="logo-period">.</span></span></Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span><div><button onClick={openApp}>Help</button><button onClick={openApp}>Community guidelines</button><button onClick={openApp}>Privacy</button></div><small>© 2026 SETTA</small></footer>

      {showDownload && <div className="download-overlay" role="dialog" aria-modal="true" aria-labelledby="download-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowDownload(false); }}>
        <div className="download-modal"><button className="download-close" aria-label="Close" onClick={() => setShowDownload(false)}><X size={19}/></button>
          <div className="download-modal-mark">S</div><div className="section-overline">CONTINUE ON MOBILE</div><h2 id="download-title">The action lives in the app.</h2>
          <p>Setta on the web is your place to discover what is happening. Download the mobile app to join a battle, play a game, follow creators and track your progress.</p>
          <div className="download-modal-actions">
            {appStoreUrl ? <a href={appStoreUrl} target="_blank" rel="noopener noreferrer"><Download size={16}/> App Store</a> : <button disabled><Download size={16}/> App Store · Coming soon</button>}
            {playStoreUrl ? <a href={playStoreUrl} target="_blank" rel="noopener noreferrer"><Download size={16}/> Google Play</a> : <button disabled><Download size={16}/> Google Play · Coming soon</button>}
          </div><div className="download-modal-foot"><ShieldCheck size={14}/> No real-money betting. Setta points have no cash value.</div>
        </div>
      </div>}
    </main>
  );
}
