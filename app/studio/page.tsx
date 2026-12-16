"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowUpRight, BarChart3, Check, Eye, EyeOff, Gamepad2, MapPin, Save, ShieldCheck, Sparkles, Swords, Users } from "lucide-react";

type StudioPayload = {
  profile: { username:string;displayName:string;bio:string;category:string;location:string|null;isPublic:boolean;updatedAt:string } | null;
  audience: { followers:number;newFollowers7d:number;newFollowers30d:number;trend:{day:string;label:string;followers:number}[] };
  performance: { battlesJoined:number;completedBattles:number;gamesPlayed:number;xpEarned:number };
  topGames: {game:string;plays:number;xp:number}[];
  recentPlays: {id:string;game:string;outcome:string;points:number;createdAt:string}[];
  recentBattles: {inviteCode:string;title:string;game:string;endedAt:string|null}[];
};

const categories = ["Entertainment","Music","Gaming","Comedy","Lifestyle","Sports","Culture","Other"];

export default function CreatorStudioPage() {
  const { data: session, status } = useSession();
  const [data,setData] = useState<StudioPayload|null>(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [form,setForm] = useState({username:"",displayName:"",bio:"",category:"Entertainment",location:"",isPublic:true});

  useEffect(() => {
    if (status === "loading") return;
    if (status !== "authenticated") { setLoading(false); return; }
    let active = true;
    Promise.all([
      fetch("/api/creator/studio",{cache:"no-store"}),
      fetch("/api/profile",{cache:"no-store"}),
    ]).then(async ([studioResponse,profileResponse]) => {
      const studioPayload = await studioResponse.json();
      const profilePayload = await profileResponse.json();
      if (!studioResponse.ok) throw new Error(studioPayload.error || "Creator Studio could not load.");
      if (!profileResponse.ok) throw new Error(profilePayload.error || "Your creator profile could not load.");
      if (!active) return;
      setData(studioPayload);
      const profile = profilePayload.profile;
      const fallback = (session?.user?.name || "setta_creator").toLowerCase().replace(/[^a-z0-9_]+/g,"_").replace(/^_+|_+$/g,"").slice(0,20) || "setta_creator";
      setForm(profile ? {
        username:profile.username,displayName:profile.displayName,bio:profile.bio,category:profile.category,
        location:profile.location || "",isPublic:profile.isPublic,
      } : {username:fallback,displayName:session?.user?.name || "",bio:"",category:"Entertainment",location:"",isPublic:true});
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : "Creator Studio could not load.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  },[status,session?.user?.name]);

  const completion = useMemo(() => {
    const checks = [form.username.trim().length>=3,form.displayName.trim().length>0,form.bio.trim().length>0,form.category.length>0,form.location.trim().length>0];
    return Math.round(checks.filter(Boolean).length/checks.length*100);
  },[form]);

  const saveProfile = async (event:React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);setError("");setNotice("");
    try {
      const response = await fetch("/api/profile",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        ...form,username:form.username.trim().toLowerCase(),displayName:form.displayName.trim(),bio:form.bio.trim(),location:form.location.trim() || undefined,
      })});
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Profile could not be saved. Check whether the username is already taken.");
      setForm(current=>({...current,username:payload.profile.username,displayName:payload.profile.displayName}));
      setData(current=>current?{...current,profile:payload.profile}:current);
      setNotice("Creator profile saved.");
    } catch(reason) {
      setError(reason instanceof Error ? reason.message : "Profile could not be saved.");
    } finally { setSaving(false); }
  };

  if (status === "loading" || loading) return <main className="studio-shell"><div className="studio-loading">Opening Creator Studio…</div></main>;
  if (status !== "authenticated") return <main className="studio-shell"><div className="studio-access"><span>SETTA CREATOR TOOLS</span><h1>Your creator workspace starts here.</h1><p>Sign in to manage your public profile and view your creator performance.</p><Link href="/sign-in">Sign in to continue <ArrowUpRight size={15}/></Link></div></main>;

  return <main className="studio-shell">
    <header className="studio-topbar">
      <Link href="/workspace" className="studio-brand"><span>S</span> setta.</Link>
      <Link href="/workspace" className="studio-back"><ArrowLeft size={14}/> Back to workspace</Link>
    </header>
    <div className="studio-content">
      <div className="studio-heading">
        <div><span className="studio-eyebrow"><Sparkles size={12}/> CREATOR TOOLS</span><h1>Creator Studio</h1><p>Your profile, audience and performance in one place.</p></div>
        <div className="studio-live-label"><i/> PRIVATE DASHBOARD</div>
      </div>
      {error && <div className="studio-alert studio-error">{error}</div>}
      {notice && <div className="studio-alert studio-success"><Check size={14}/>{notice}</div>}
      <section className="studio-metrics">
        <article><span><Users size={13}/> TOTAL FOLLOWERS</span><strong>{(data?.audience.followers ?? 0).toLocaleString()}</strong><small>People following your creator profile</small></article>
        <article><span><ArrowUpRight size={13}/> NEW FOLLOWERS · 7 DAYS</span><strong>{(data?.audience.newFollowers7d ?? 0).toLocaleString()}</strong><small>{(data?.audience.newFollowers30d ?? 0).toLocaleString()} added in the last 30 days</small></article>
        <article><span><Swords size={13}/> BATTLES COMPLETED</span><strong>{(data?.performance.completedBattles ?? 0).toLocaleString()}</strong><small>{(data?.performance.battlesJoined ?? 0).toLocaleString()} total battles joined</small></article>
        <article><span><Gamepad2 size={13}/> GAME XP EARNED</span><strong>{(data?.performance.xpEarned ?? 0).toLocaleString()}</strong><small>{(data?.performance.gamesPlayed ?? 0).toLocaleString()} saved game plays · non-cash XP</small></article>
      </section>
      <section className="studio-panel studio-audience-panel"><div className="studio-panel-heading"><div><span>AUDIENCE MOMENTUM</span><h2>New followers</h2><p>Daily follows over the last seven days.</p></div><Users size={17}/></div><div className="studio-audience-chart">{(data?.audience.trend||[]).map(day=><div className="studio-audience-day" key={day.day}><div className="studio-audience-bar-track"><i style={{height:(Math.max(4,day.followers/Math.max(1,...(data?.audience.trend||[]).map(item=>item.followers))*100))+"%"}}/></div><strong>{day.followers}</strong><small>{day.label}</small></div>)}</div></section>
      <div className="studio-main-grid">
        <section className="studio-panel studio-profile-panel">
          <div className="studio-panel-heading"><div><span>YOUR PUBLIC PRESENCE</span><h2>Creator profile</h2><p>Keep your identity clear and easy to discover.</p></div><span className="studio-completion">{completion}% COMPLETE</span></div>
          <div className="studio-progress"><i style={{width:`${completion}%`}}/></div>
          <form onSubmit={saveProfile} className="studio-profile-form">
            <label>Display name<input value={form.displayName} onChange={e=>setForm(current=>({...current,displayName:e.target.value}))} maxLength={48} required placeholder="Your creator name"/></label>
            <label>Username<div className="studio-username-field"><span>@</span><input value={form.username} onChange={e=>setForm(current=>({...current,username:e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,"")}))} minLength={3} maxLength={24} pattern="[a-z0-9_]+" required placeholder="yourhandle"/></div><small>3–24 characters. Letters, numbers and underscores only.</small></label>
            <label>Creator bio<textarea value={form.bio} onChange={e=>setForm(current=>({...current,bio:e.target.value}))} maxLength={160} rows={3} placeholder="Tell people what you create."/></label>
            <div className="studio-form-row"><label>Category<select value={form.category} onChange={e=>setForm(current=>({...current,category:e.target.value}))}>{categories.map(category=><option key={category}>{category}</option>)}</select></label><label>Location <span className="studio-optional">OPTIONAL</span><div className="studio-location-field"><MapPin size={14}/><input value={form.location} onChange={e=>setForm(current=>({...current,location:e.target.value}))} maxLength={64} placeholder="City, country"/></div></label></div>
            <div className="studio-visibility-row"><div><strong>{form.isPublic ? <Eye size={15}/> : <EyeOff size={15}/>} Public creator profile</strong><small>{form.isPublic ? "Your profile can appear in creator discovery." : "Your profile is hidden from public creator pages."}</small></div><button type="button" role="switch" aria-checked={form.isPublic} className={form.isPublic?"studio-switch is-on":"studio-switch"} onClick={()=>setForm(current=>({...current,isPublic:!current.isPublic}))}><i/></button></div>
            <button className="studio-save-button" type="submit" disabled={saving}><Save size={15}/>{saving?"Saving profile…":"Save profile"}</button>
          </form>
          {data?.profile?.username && data.profile.isPublic && <Link className="studio-public-link" href={`/creator/${encodeURIComponent(data.profile.username)}`} target="_blank">View public creator profile <ArrowUpRight size={14}/></Link>}
        </section>
        <div className="studio-side-column">
          <section className="studio-panel">
            <div className="studio-panel-heading"><div><span>WHAT'S WORKING</span><h2>Top games</h2><p>Based on your saved game activity.</p></div><BarChart3 size={17}/></div>
            {data?.topGames.length ? <div className="studio-top-games">{data.topGames.map((game,index)=><div key={game.game}><span className="studio-game-rank">0{index+1}</span><div><strong>{game.game}</strong><small>{game.plays.toLocaleString()} plays · {game.xp.toLocaleString()} XP</small></div><div className="studio-game-bar"><i style={{width:`${Math.max(8,game.plays/Math.max(...data.topGames.map(item=>item.plays))*100)}%`}}/></div></div>)}</div> : <div className="studio-empty">Your most-played games will appear here as you play.</div>}
          </section>
          <section className="studio-panel">
            <div className="studio-panel-heading"><div><span>RECENT ACTIVITY</span><h2>Latest game plays</h2></div><ShieldCheck size={17}/></div>
            {data?.recentPlays.length ? <div className="studio-recent-list">{data.recentPlays.map(play=><div key={play.id}><span><strong>{play.game}</strong><small>{play.outcome} · {new Date(play.createdAt).toLocaleDateString()}</small></span><b>+{play.points} XP</b></div>)}</div> : <div className="studio-empty">No saved game plays yet. Your activity will appear here.</div>}
          </section>
          <section className="studio-panel"><div className="studio-panel-heading"><div><span>COMPETITION HISTORY</span><h2>Recent battles</h2></div><Swords size={17}/></div>{data?.recentBattles.length ? <div className="studio-recent-list">{data.recentBattles.map(battle=><div key={battle.inviteCode}><span><strong>{battle.title}</strong><small>{battle.game} · {battle.endedAt?new Date(battle.endedAt).toLocaleDateString():"Completed"}</small></span><Link href={"/match/"+encodeURIComponent(battle.inviteCode)} aria-label={"View "+battle.title+" result"}><ArrowUpRight size={15}/></Link></div>)}</div> : <div className="studio-empty">Completed battles will appear here after your first match.</div>}</section>
          <div className="studio-guidance"><ShieldCheck size={16}/><p>Audience totals are aggregate counts. Game XP is non-cash progression and is separate from wallet tokens and creator earnings.</p></div>
        </div>
      </div>
    </div>
    <footer className="studio-footer"><span>SETTA CREATOR STUDIO</span><Link href="/workspace">Return to Setta <ArrowUpRight size={13}/></Link></footer>
  </main>;
}
