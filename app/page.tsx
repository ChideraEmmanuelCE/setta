import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Gamepad2, Play, ShieldCheck, Sparkles, Swords, Trophy, Users, Zap } from "lucide-react";

const appStoreUrl = process.env.NEXT_PUBLIC_APP_STORE_URL;
const playStoreUrl = process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL;

const features = [
  { icon: Swords, number: "01", title: "Creator battles", description: "Bring creators and communities together for head-to-head moments worth showing up for." },
  { icon: Gamepad2, number: "02", title: "Quick-play games", description: "Jump into lightweight social games built for friendly competition and shared fun." },
  { icon: Users, number: "03", title: "A community around every match", description: "Discover creators, follow the action and share invitations with your people." },
];

export default function LandingPage() {
  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link href="/" className="landing-brand" aria-label="Setta home"><span className="landing-brand-mark">S</span><span>setta<span>.</span></span></Link>
        <nav className="landing-nav-links" aria-label="Main navigation">
          <a href="#experience">Experience</a><a href="#how-it-works">How it works</a><a href="#games">Games</a>
        </nav>
        <div className="landing-nav-actions"><Link href="/sign-in" className="landing-signin">Sign in</Link><Link href="/workspace" className="landing-nav-cta">Open Setta <ArrowUpRight size={15}/></Link></div>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-noise" />
        <div className="landing-hero-grid">
          <div className="landing-hero-copy">
            <div className="landing-eyebrow"><span className="landing-eyebrow-dot"/> SOCIAL PLAY, WITH AN EDGE</div>
            <h1>Make every<br/>moment <em>count.</em></h1>
            <p className="landing-hero-description">Creator battles. Quick games. Real community energy. Setta brings the action together in one place.</p>
            <div className="landing-hero-actions"><Link href="/workspace" className="landing-primary">Enter Setta <ArrowUpRight size={17}/></Link><a href="#experience" className="landing-secondary">Discover the experience <ArrowDown size={15}/></a></div>
            <div className="landing-proof"><span><ShieldCheck size={15}/> Built for social play</span><i/><span><Zap size={14}/> Made for the moment</span></div>
          </div>
          <div className="landing-visual" aria-label="Illustration of a creator battle">
            <div className="landing-visual-orbit orbit-a"/><div className="landing-visual-orbit orbit-b"/>
            <div className="landing-visual-label label-top"><span/> LIVE ENERGY <b>01 / 03</b></div>
            <div className="landing-match-card">
              <div className="landing-match-head"><span>SETTA ARENA</span><span className="landing-live"><i/> LIVE MATCH</span></div>
              <div className="landing-match-title">CREATOR<br/><em>SHOWDOWN</em></div>
              <div className="landing-players">
                <div className="landing-player"><div className="landing-player-avatar avatar-mira">M</div><b>Mira V.</b><small>TEAM NORTH</small></div>
                <span className="landing-versus">VS</span>
                <div className="landing-player"><div className="landing-player-avatar avatar-kenny">K</div><b>Kenny J.</b><small>TEAM SOUTH</small></div>
              </div>
              <div className="landing-score"><span>8,420</span><span>3,960</span></div>
              <div className="landing-score-track"><i/></div>
              <div className="landing-match-foot"><span>COMMUNITY SUPPORT</span><span>02:18 ELAPSED</span></div>
            </div>
            <div className="landing-float float-viewers"><Users size={15}/><span><b>2.4K</b><small>watching together</small></span></div>
            <div className="landing-float float-game"><Gamepad2 size={16}/><span><b>Quick play</b><small>Your next move awaits</small></span></div>
            <div className="landing-visual-caption">THE NEXT BIG MOMENT STARTS WITH YOU.</div>
          </div>
        </div>
        <div className="landing-hero-bottom"><span>01 — PLAY TOGETHER</span><span>SCROLL TO EXPLORE <ArrowDown size={13}/></span></div>
      </section>

      <section className="landing-intro" id="experience">
        <div className="landing-section-kicker">A DIFFERENT KIND OF PLAY</div>
        <div className="landing-intro-grid"><h2>Not just watching.<br/><em>Part of the action.</em></h2><p>Setta turns creator moments into shared experiences. Follow the match, back your favourite side and find a new game to play with your community.</p></div>
      </section>

      <section className="landing-features">
        {features.map(({icon:Icon,number,title,description})=><article className="landing-feature" key={number}><div className="landing-feature-top"><span>{number} / 03</span><Icon size={20}/></div><div className="landing-feature-bottom"><h3>{title}</h3><p>{description}</p><span className="landing-feature-arrow"><ArrowUpRight size={17}/></span></div></article>)}
      </section>

      <section className="landing-showcase" id="how-it-works">
        <div className="landing-showcase-art"><div className="showcase-ring ring-one"/><div className="showcase-ring ring-two"/><div className="showcase-symbol"><Swords size={52}/></div><div className="showcase-chip chip-one">CHALLENGE ACCEPTED</div><div className="showcase-chip chip-two">YOUR COMMUNITY. YOUR SIDE.</div></div>
        <div className="landing-showcase-copy"><div className="landing-section-kicker">HOW SETTA MOVES</div><h2>Find your people.<br/><em>Pick your side.</em></h2><ol><li><span>01</span><div><b>Discover</b><p>Explore creators, challenges and games that catch your attention.</p></div></li><li><span>02</span><div><b>Join in</b><p>Open a battle invitation or jump into a quick-play experience.</p></div></li><li><span>03</span><div><b>Make it count</b><p>Bring your people along and be part of the moment.</p></div></li></ol><Link href="/workspace" className="landing-text-link">Explore the Setta workspace <ArrowRight size={16}/></Link></div>
      </section>

      <section className="landing-games" id="games">
        <div className="landing-games-heading"><div><div className="landing-section-kicker">SHORT ON TIME? PERFECT.</div><h2>Pick a game.<br/><em>Get in the moment.</em></h2></div><p>Quick experiences designed to bring people together. Start with the games available in the Setta preview.</p></div>
        <div className="landing-game-list"><div><span className="game-number">01</span><div><b>Even or Odd</b><small>A quick prediction game</small></div><span className="game-type">QUICK PLAY</span><Gamepad2 size={19}/></div><div><span className="game-number">02</span><div><b>Spin the Bottle</b><small>A social game for your circle</small></div><span className="game-type">SOCIAL</span><Sparkles size={19}/></div><div><span className="game-number">03</span><div><b>Lucky Spin</b><small>A wheel-inspired experience</small></div><span className="game-type">WHEEL</span><Zap size={19}/></div></div>
        <p className="landing-disclaimer">Game experiences shown are previews. No real-money wagering or prize payouts are enabled.</p>
      </section>

      <section className="landing-download">
        <div><div className="landing-section-kicker">TAKE SETTA WITH YOU</div><h2>Your next moment<br/><em>is closer than you think.</em></h2><p>Setta mobile releases are being prepared. Follow the official store links when they become available.</p></div>
        <div className="landing-store-links">
          {appStoreUrl ? <a href={appStoreUrl} target="_blank" rel="noopener noreferrer" className="landing-store"><span className="store-apple">●</span><span><small>Download on the</small><b>App Store</b></span></a> : <div className="landing-store landing-store-soon"><span className="store-apple">●</span><span><small>Coming soon to</small><b>App Store</b></span></div>}
          {playStoreUrl ? <a href={playStoreUrl} target="_blank" rel="noopener noreferrer" className="landing-store"><span className="store-play">▶</span><span><small>Get it on</small><b>Google Play</b></span></a> : <div className="landing-store landing-store-soon"><span className="store-play">▶</span><span><small>Coming soon to</small><b>Google Play</b></span></div>}
        </div>
      </section>

      <footer className="landing-footer"><Link href="/" className="landing-brand"><span className="landing-brand-mark">S</span><span>setta<span>.</span></span></Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span><div><Link href="/sign-in">Sign in</Link><Link href="/workspace">Workspace</Link></div><small>© 2026 SETTA</small></footer>
    </main>
  );
}
