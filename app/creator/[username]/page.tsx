"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, Share2, Swords, Trophy, Users, UserRound } from "lucide-react";

type RelatedCreator = { username:string; displayName:string; category:string; location:string|null; image:string|null; followerCount:number };

type CreatorProfile = {
  username: string;
  image: string | null;
  displayName: string;
  bio: string;
  category: string;
  location: string | null;
  joinedAt: string;
  followerCount: number;
  battlesPlayed: number;
  wins: number;
  ties: number;
  winRate: number | null;
  recentMatches: { inviteCode: string; title: string; game: string; endedAt: string; outcome: string }[];
  progression: { totalXp: number; roundsPlayed: number; bestRound: number; level: number; levelProgress: number; xpToNextLevel: number; achievements: { id: string; title: string; description: string; requirement: string; unlocked: boolean }[] };
};

export default function PublicCreatorPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const [creator, setCreator] = useState<CreatorProfile | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [following, setFollowing] = useState<boolean | null>(null);
  const [followLoaded, setFollowLoaded] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [followerCount, setFollowerCount] = useState<number | null>(null);
  const [relatedCreators, setRelatedCreators] = useState<RelatedCreator[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/creators/${encodeURIComponent(username)}/public`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Creator profile unavailable.");
        if (active) setCreator(payload.creator);
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load this profile.");
      });
    return () => { active = false; };
  }, [username]);

  useEffect(() => {
    let active = true;
    fetch(`/api/creators/${encodeURIComponent(username)}/follow`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) return;
        if (active) {
          setFollowing(payload.following);
          setFollowerCount(payload.followerCount);
          setFollowLoaded(true);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [username]);

  useEffect(() => {
    if (!creator) return;
    let active = true;
    setRelatedLoading(true);
    const params = new URLSearchParams({ category: creator.category, limit: "6" });
    fetch(`/api/creators/discover?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Related creators are unavailable.");
        if (active) setRelatedCreators((Array.isArray(payload.creators) ? payload.creators : []).filter((item: RelatedCreator) => item.username !== creator.username).slice(0, 4));
      })
      .catch(() => { if (active) setRelatedCreators([]); })
      .finally(() => { if (active) setRelatedLoading(false); });
    return () => { active = false; };
  }, [creator]);

  const toggleFollow = async () => {
    if (following === null || followBusy) return;
    setFollowBusy(true);
    try {
      const response = await fetch(`/api/creators/${encodeURIComponent(username)}/follow`, { method: following ? "DELETE" : "POST" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Unable to update follow status.");
      setFollowing(payload.following);
      setFollowerCount(payload.followerCount);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update follow status.");
    } finally {
      setFollowBusy(false);
    }
  };

  const shareProfile = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: `${creator?.displayName || "Setta creator"} on Setta`, text: "Check out this creator on Setta.", url });
      else { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
      catch { setError("Unable to share this profile on this device."); }
    }
  };

  return <main className="public-creator-shell">
    <header className="public-creator-nav">
      <Link href="/" className="public-match-brand"><span>S</span> setta.</Link>
      <Link href="/battles" className="public-creator-nav-link">Open Setta <ArrowLeft size={13}/></Link>
    </header>
    <section className="public-creator-content">
      {error ? <div className="public-creator-empty"><span>CREATOR PROFILE</span><h1>This profile is unavailable.</h1><p>{error}</p><Link href="/leaderboard">Explore creators</Link></div>
      : !creator ? <div className="public-creator-loading">Loading creator profile…</div>
      : <>
        <div className="public-creator-kicker">SETTA CREATOR PROFILE <i/> PUBLIC PROFILE</div>
        <section className="public-creator-hero">
          <div className="public-creator-avatar">{creator.image ? <img src={creator.image} alt={creator.displayName+" profile photo"}/> : <UserRound size={36}/>}</div>
          <div className="public-creator-identity">
            <span className="public-creator-category">{creator.category}</span>
            <h1>{creator.displayName}</h1>
            <p>@{creator.username}</p>
          </div>
          <div className="public-creator-actions">
            <Link href={"/messages?to="+encodeURIComponent(creator.username)} className="public-creator-follow">Message</Link>
            {followLoaded && following !== null
              ? <button className={following ? "public-creator-follow is-following" : "public-creator-follow"} onClick={() => void toggleFollow()} disabled={followBusy}>{following ? "Following" : "Follow creator"}</button>
              : <Link href="/sign-in" className="public-creator-follow">Sign in to follow</Link>}
            <button className="public-creator-share" onClick={() => void shareProfile()}><Share2 size={15}/>{copied ? "Copied" : "Share profile"}</button>
          </div>
        </section>
        {creator.bio ? <p className="public-creator-bio">{creator.bio}</p> : <p className="public-creator-bio muted">This creator has not added a bio yet.</p>}
        <div className="public-creator-meta">
          {creator.location && <span><MapPin size={13}/>{creator.location}</span>}
          <span><CalendarDays size={13}/>Joined {new Date(creator.joinedAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>
        </div>
        <section className="public-creator-stats">
          <div><span><Users size={13}/> FOLLOWERS</span><strong>{(followerCount ?? creator.followerCount).toLocaleString()}</strong></div>
          <div><span><Swords size={13}/> MATCHES</span><strong>{creator.battlesPlayed.toLocaleString()}</strong></div>
          <div><span><Trophy size={13}/> WINS</span><strong>{creator.wins.toLocaleString()}</strong></div>
          <div><span>WIN RATE</span><strong>{creator.winRate === null ? "—" : `${creator.winRate}%`}</strong></div>
        </section>
        <section className="public-creator-progression">
          <div className="public-creator-section-head"><div><span>GAME PROGRESSION</span><h2>Level {creator.progression.level}</h2></div><strong>{creator.progression.totalXp.toLocaleString()} XP</strong></div>
          <div className="creator-xp-track"><i style={{ width: `${creator.progression.levelProgress}%` }}/></div>
          <div className="creator-xp-meta"><span>{creator.progression.levelProgress} / 100 XP to next level</span><span>{creator.progression.roundsPlayed.toLocaleString()} rounds played</span></div>
          <div className="creator-achievement-grid">{creator.progression.achievements.map((achievement) => <div className={achievement.unlocked ? "creator-achievement unlocked" : "creator-achievement"} key={achievement.id}><span>{achievement.unlocked ? "UNLOCKED" : "LOCKED"}</span><strong>{achievement.title}</strong><small>{achievement.description}</small></div>)}</div>
        </section>
        <section className="public-creator-record">
          <div className="public-creator-section-head"><div><span>RECENT ACTIVITY</span><h2>Match record</h2></div><small>{creator.ties} TIES</small></div>
          {creator.recentMatches.length ? creator.recentMatches.map((match) => <div className="public-creator-match" key={match.inviteCode}>
            <div><strong>{match.title}</strong><span>{match.game} <i/> {new Date(match.endedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span></div>
            <span className={match.outcome === "WON" ? "won" : match.outcome === "TIED" ? "tied" : ""}>{match.outcome}</span>
          </div>) : <p className="public-creator-no-matches">No completed matches yet. The record will appear here after this creator finishes a battle.</p>}
        </section>
        <section className="public-creator-related">
          <div className="public-creator-section-head"><div><span>KEEP EXPLORING</span><h2>More creators</h2></div><Link href="/leaderboard">Explore all <ArrowRight size={13}/></Link></div>
          {relatedLoading ? <p className="public-creator-no-matches">Finding creators in this category…</p> : relatedCreators.length ? <div className="public-creator-related-grid">{relatedCreators.map((person) => <Link href={`/creator/${encodeURIComponent(person.username)}`} className="public-creator-related-card" key={person.username}><span className="public-creator-related-avatar">{person.image ? <img src={person.image} alt={person.displayName+" profile photo"}/> : <UserRound size={20}/>}</span><span className="public-creator-related-info"><strong>{person.displayName}</strong><small>@{person.username}</small><small>{person.category} · {person.followerCount.toLocaleString()} followers</small></span><ArrowRight size={14}/></Link>)}</div> : <p className="public-creator-no-matches">More creators will appear here as the community grows.</p>}
        </section>
        <p className="public-creator-note">Profile statistics and game progression are calculated from saved Setta activity. XP and achievements are non-cash game progress, not wallet tokens or creator earnings.</p>
      </>}
    </section>
    <footer className="public-creator-footer"><Link href="/workspace"><ArrowLeft size={13}/> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
