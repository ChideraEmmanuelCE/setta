"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, CircleDot, Compass, Coins, Dices, Gamepad2, Gift, Grid3X3, Home, Menu, Moon, Palette, RotateCw, Spade, Sun, Swords, Target, Trophy, Users, UserRound, X } from "lucide-react";
import { LiveSports } from "@/components/live-sports";

const games = [
  { name:"Even or Odd",category:"QUICK PICK",detail:"Call the parity. Reveal the number." },
  { name:"Spin the Bottle",category:"SOCIAL GAME",detail:"Bring the room together with a random prompt." },
  { name:"Lucky Spin",category:"WHEEL GAME",detail:"Spin the prize wheel for experience points." },
  { name:"Coin Flip",category:"QUICK GUESS",detail:"Heads or tails? Make your call before the reveal." },
  { name:"High or Low",category:"CARD GUESS",detail:"Predict the card value and test your read." },
  { name:"Mystery Boxes",category:"HIDDEN REWARD",detail:"Pick one sealed box and reveal the winning box." },
  { name:"Safe Tiles",category:"PICK & REVEAL",detail:"Choose a tile. Avoid the hidden trap." },
  { name:"Target Dice",category:"DICE CHALLENGE",detail:"Call the total before two dice are revealed." },
  { name:"Hot Seat Draw",category:"SOCIAL DRAW",detail:"Choose a seat and see if the draw picks you." },
  { name:"Color Drop",category:"COLOUR PICK",detail:"Choose a colour before the drop lands." },
];

function GameGlyph({name}:{name:string}) {
  const props={size:17,strokeWidth:2};
  if(name==="Even or Odd") return <CircleDot {...props}/>;
  if(name==="Spin the Bottle") return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 2h6v4c0 1.5 1 2.5 2.5 4S20 13 20 15v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5c0-2 1-3.5 2.5-5S9 7.5 9 6V2Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9 3h6M7 15h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>;
  if(name==="Lucky Spin") return <RotateCw {...props}/>;
  if(name==="Coin Flip") return <Coins {...props}/>;
  if(name==="High or Low") return <Spade {...props}/>;
  if(name==="Mystery Boxes") return <Gift {...props}/>;
  if(name==="Safe Tiles") return <Grid3X3 {...props}/>;
  if(name==="Target Dice") return <Target {...props}/>;
  if(name==="Hot Seat Draw") return <Users {...props}/>;
  if(name==="Color Drop") return <Palette {...props}/>;
  return <Dices {...props}/>;
}

type CreatorPreview = {
  username: string;
  displayName: string;
  category: string;
  location: string | null;
  image: string | null;
  followerCount: number;
  isFollowing?: boolean;
};
type BattlePreview = {
  id: string;
  inviteCode: string;
  title: string;
  game: string;
  category: string;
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
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const openApp = () => setShowDownload(true);
  const toggleCreatorFollow = async (username: string, currentlyFollowing: boolean) => {
    try {
      const response = await fetch(`/api/creators/${encodeURIComponent(username)}/follow`, { method: currentlyFollowing ? "DELETE" : "POST" });
      const payload = await response.json();
      if (response.status === 401) { window.location.href = "/sign-in"; return; }
      if (!response.ok) throw new Error(payload.error || "Follow action failed.");
      setCreatorProfiles((current) => current.map((creator) => creator.username === username
        ? { ...creator, isFollowing: payload.following, followerCount: payload.followerCount }
        : creator));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Follow action failed. Try again.");
    }
  };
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

  return (
    <main className={"setta-app " + theme}>
      <header className="topbar">
        <Link href="/" className="brand" aria-label="Setta home"><span className="brand-symbol">S</span><span>Setta</span></Link>
        <nav className={"primary-nav"+(showMobileMenu?" is-open":"")} aria-label="Main navigation">
          <button className="nav-current" onClick={() => {setShowMobileMenu(false);window.scrollTo({top:0,behavior:"smooth"})}}>Home</button>
          <button onClick={() => {setShowMobileMenu(false);document.getElementById("battles")?.scrollIntoView({behavior:"smooth"})}}>Battles</button>
          <button onClick={() => {setShowMobileMenu(false);document.getElementById("games")?.scrollIntoView({behavior:"smooth"})}}>Games</button>
          <button onClick={() => {setShowMobileMenu(false);document.getElementById("creators")?.scrollIntoView({behavior:"smooth"})}}>Creators</button>
          <Link href="/wallet" onClick={() => setShowMobileMenu(false)}>Wallet</Link>
        </nav>
        <div className="top-actions">
          <button className="mode-switch" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle colour theme">{theme === "dark" ? <Moon size={15} strokeWidth={1.8}/> : <Sun size={15} strokeWidth={1.8}/> }{theme === "dark" ? "Dark" : "Light"}</button>
          <Link className="login-link" href="/sign-in">Log in</Link>
          <button className="join-button" onClick={openApp}>Join Setta</button>
        </div>
        <button className="mobile-menu-toggle" onClick={() => setShowMobileMenu(!showMobileMenu)} aria-label={showMobileMenu?"Close navigation":"Open navigation"}>{showMobileMenu?<X size={17}/>:<Menu size={17}/>}</button><Link className="mobile-wallet" href="/wallet" aria-label="Open wallet"><Coins size={16}/></Link><button className="mobile-theme-switch" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle colour theme">{theme === "dark" ? <Sun size={16}/> : <Moon size={16}/>}</button><button className="mobile-get-app" onClick={openApp}>Join Setta</button>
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
          <button onClick={() => window.location.assign("/games")}><Activity size={16}/>My activity</button>
          <button onClick={() => window.location.assign("/community")}><Compass size={16}/>Following & community</button>
          <div className="side-download">
            <div className="side-download-title">The game starts in your browser.</div>
            <p>Create a challenge, play with friends and keep your progress on Setta.</p>
            <button onClick={openApp}>Create account <ArrowUpRight size={15} aria-hidden="true"/></button>
          </div>
          <div className="side-legal">18+ where applicable · Play responsibly</div>
        </aside>

        <section className="content-column">
          <div className="welcome-row">
            <div><div className="eyebrow">WELCOME TO SETTA</div><h1>Find your <span>game.</span></h1><p>Creator battles. Social games. A community to play with.</p></div>
            <div className="welcome-actions"><Link href="/battles">Explore battles <ArrowUpRight size={15} aria-hidden="true"/></Link></div>
          </div>

          <section className="hero-feature">
            <div className="hero-photo" style={{backgroundImage:"linear-gradient(90deg,rgba(8,9,11,.94) 0%,rgba(8,9,11,.72) 42%,rgba(8,9,11,.06) 100%),url('https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1600&q=90')"}}/>
            <div className="hero-copy"><div className="hero-kicker"><span className="red-pin"/> SETTA GAME CENTRE</div><h2>FIND YOUR<br/><span>NEXT GAME.</span></h2><p>Discover open battles, play social games and meet creators from the Setta community.</p>
              <div className="hero-live-meta">BATTLES <span className="hero-meta-divider"/> SOCIAL GAMES · CREATORS · COMMUNITY</div>
              <Link href="/games" className="hero-button">Explore games <ArrowUpRight size={15} aria-hidden="true"/></Link>
            </div>
            <div className="hero-tag">YOUR GAME. YOUR COMMUNITY. <span>SETTA</span></div>
          </section>

          <LiveSports />

          <section className="section-block battle-discovery" id="battles">
            <div className="section-heading"><div><div className="eyebrow">FIND YOUR NEXT MATCHUP</div><h2>Open battles</h2><p className="creator-section-intro">Join a community challenge or create one with your own rules.</p></div><Link className="section-link" href="/battles">Explore battles <ArrowRight size={15}/></Link></div>
            {battleLoading ? <div className="discovery-empty">Loading open challenges…</div> : openBattles.length ? <div className="open-battle-grid">{openBattles.map((battle) => <article className="open-battle-card" key={battle.inviteCode}>
              <div className="open-battle-top"><span className="open-battle-status"><i/> OPEN CHALLENGE</span><small>{battle.format}</small></div>
              <h3>{battle.title}</h3><p>{battle.category} · {battle.game} · Hosted by {battle.hostName}</p>
              <div className="open-battle-bottom"><span><Users size={13}/>{battle.participantCount}/{battle.capacity} players</span><Link href={"/battle/"+encodeURIComponent(battle.inviteCode)}>View challenge <ArrowUpRight size={13}/></Link></div>
            </article>)}</div> : <div className="discovery-empty"><div><Swords size={20}/></div><strong>No open battles just yet.</strong><p>Be the first to set up a challenge and invite your community.</p><Link href="/battles">Create a battle <ArrowRight size={14}/></Link></div>}
          </section>
          <section className="section-block" id="games">
            <div className="section-heading"><div><div className="eyebrow">TEN GAMES TO PLAY</div><h2>Quick games</h2><p className="creator-section-intro">Ten distinct quick games. Results are saved to your Setta XP record.</p></div><Link className="section-link" href="/games">Open game room <ArrowRight size={15}/></Link></div>
            <div className="game-grid">{games.map(g=><Link className={"game-card game-card-"+g.name.toLowerCase().replaceAll(" ","-")} key={g.name} href={"/games?game="+encodeURIComponent(g.name)}><div className="game-art" aria-hidden="true"><GameGlyph name={g.name}/></div><div className="game-info"><b>{g.name}</b><small>{g.detail}</small><span>Open game <ArrowUpRight size={14} aria-hidden="true"/></span></div></Link>)}</div>
          </section>

          <section className="section-block battle-section">
            <div className="section-heading"><div><div className="eyebrow">CREATOR COMPETITION</div><h2>Make it a head-to-head.</h2></div><Link className="section-link" href="/battles">Create a battle <ArrowRight size={15}/></Link></div>
            <div className="battle-feature">
              <div className="battle-photo" style={{backgroundImage:"url('https://images.unsplash.com/photo-1521412644187-c49fa049e84d?auto=format&fit=crop&w=1000&q=85')"}}/>
              <div className="battle-content"><span className="battle-label">YOUR COMMUNITY. YOUR CHALLENGE.</span><h3>Bring your people.<br/>Play it out.</h3><p>Create a room, invite an opponent and compete across Setta’s launch games.</p><Link href="/battles">Build a challenge <ArrowUpRight size={15}/></Link></div>
              <div className="battle-number">S / 02</div>
            </div>
          </section>

          <section className="section-block creators-section" id="creators">
            <div className="section-heading"><div><div className="eyebrow">MEET THE COMMUNITY</div><h2>Players & creators</h2><p className="creator-section-intro">Real public profiles from the Setta community. Follow creators, explore their records and find your next opponent.</p></div><Link className="section-link" href="/leaderboard">Leaderboard <ArrowRight size={15}/></Link></div>
            <div className="creator-preview-note"><span className="creator-note-dot"/><span>PUBLIC CREATOR PROFILES</span><small>Live community data</small></div>
            {creatorLoading ? <div className="discovery-empty">Loading creator profiles…</div> : creatorProfiles.length ? <div className="creator-grid">{creatorProfiles.map((c,index)=><article className="creator-card" key={c.username}>
              <Link className="creator-profile-open" href={"/creator/"+encodeURIComponent(c.username)} aria-label={"Open "+c.displayName+"'s profile"}>
                <div className="creator-cover">{c.image ? <img src={c.image} alt={c.displayName+" profile photo"}/> : <div className="creator-avatar-empty"><UserRound size={32}/></div>}<span className="creator-rank">#{String(index+1).padStart(2,"0")} DISCOVERED</span><span className="creator-country">{c.location || "Setta member"}</span></div>
                <div className="creator-details"><div className="creator-name-line"><b>{c.displayName}</b><span className="creator-xp">{c.followerCount.toLocaleString()} followers</span></div><small>@{c.username}</small><span className="creator-specialty">{c.category}</span>
                  <div className="creator-stats"><span><b>{c.followerCount.toLocaleString()}</b><small>FOLLOWERS</small></span><span><b>PUBLIC</b><small>PROFILE</small></span><span><b>SETTA</b><small>MEMBER</small></span></div>
                </div>
              </Link>
              <div className="creator-card-actions"><button type="button" className={c.isFollowing ? "creator-follow-button is-following" : "creator-follow-button"} onClick={() => void toggleCreatorFollow(c.username, Boolean(c.isFollowing))}>{c.isFollowing ? "Following" : "Follow creator"}</button><Link href={"/creator/"+encodeURIComponent(c.username)}>View profile <ArrowUpRight size={13}/></Link></div>
            </article>)}</div> : <div className="discovery-empty"><div><Users size={20}/></div><strong>Creator profiles will appear here.</strong><p>Set up a public profile in Setta Studio to join the discovery list.</p><Link href="/studio">Set up your profile <ArrowRight size={14}/></Link></div>}
          </section>
          <footer className="page-footer"><Link href="/" className="brand"><span className="brand-symbol">S</span><span>Setta</span></Link><span>SPORTS. GAMES. COMMUNITY.</span><div><button onClick={openApp}>About</button><button onClick={openApp}>Help</button><button onClick={openApp}>Guidelines</button></div><small>© 2026 Setta</small></footer>
        </section>

        <aside className="right-column">
          <div className="right-download"><div className="eyebrow">YOUR NEXT MOVE</div><h3>Take Setta<br/>with you.</h3><p>Join from your browser to create battles, play launch games and track your progress.</p><button onClick={openApp}>Continue to Setta <ArrowUpRight size={15} aria-hidden="true"/></button></div>
          <div className="right-block"><div className="eyebrow">QUICK ACCESS</div><h3>Explore Setta</h3><button onClick={() => document.getElementById("live-sports")?.scrollIntoView({behavior:"smooth"})}><span className="rank-num">01</span><span><b>Live sports</b><small>Connected match feed</small></span><ArrowUpRight size={14} aria-hidden="true"/></button><button onClick={() => document.getElementById("games")?.scrollIntoView({behavior:"smooth"})}><span className="rank-num">02</span><span><b>All games</b><small>Ten launch games</small></span><ArrowUpRight size={14} aria-hidden="true"/></button><button onClick={() => document.getElementById("battles")?.scrollIntoView({behavior:"smooth"})}><span className="rank-num">03</span><span><b>Open battles</b><small>Community-created challenges</small></span><ArrowUpRight size={14} aria-hidden="true"/></button></div>
          <div className="right-safety"><b>Play for the experience.</b><p>Setta XP is for progression only. It has no cash value and cannot be withdrawn.</p></div>
        </aside>
      </div>

      {showDownload && <div className="app-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="app-modal-title" onMouseDown={e=>{if(e.target===e.currentTarget)setShowDownload(false)}}><div className="app-modal"><button className="modal-x" onClick={()=>setShowDownload(false)} aria-label="Close"><X size={18}/></button><div className="modal-brand">S</div><div className="eyebrow">YOUR SETTA ACCOUNT</div><h2 id="app-modal-title">Your next round starts here.</h2><p>Sign in to create battles, join community rooms, play launch games and keep your profile and XP in sync. Setta works in your browser.</p><div className="store-actions"><Link href="/sign-in">Sign in or create account <ArrowUpRight size={15} aria-hidden="true"/></Link><Link href="/battles">Explore open battles <ArrowUpRight size={15} aria-hidden="true"/></Link></div><small>Setta launch games award non-cash experience points. Token-based play and cash payouts are not enabled.</small></div></div>}
    </main>
  );
}
