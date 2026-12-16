"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, EyeOff, RefreshCw, ShieldAlert } from "lucide-react";

type Report = {
  postId:string;reporterId:string;reason:string;details:string|null;status:string;
  reportedAt:string;postBody:string;postHidden:boolean;authorName:string;authorUsername:string;
  reporterName:string|null;reporterEmail:string|null;
};

const reasonLabels:Record<string,string>={SPAM:"Spam or misleading content",HARASSMENT:"Harassment or bullying",HATE:"Hateful or abusive content",IMPERSONATION:"Impersonation",OTHER:"Other concern"};

export default function ModerationPage(){
  const [reports,setReports]=useState<Report[]>([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [forbidden,setForbidden]=useState(false);

  const load=useCallback(async()=>{
    setLoading(true);setError("");setForbidden(false);
    try{
      const response=await fetch("/api/admin/community/reports",{cache:"no-store"});
      const payload=await response.json();
      if(response.status===403){setForbidden(true);setReports([]);return}
      if(!response.ok)throw new Error(payload.error||"Moderation queue could not load.");
      setReports(Array.isArray(payload.reports)?payload.reports:[]);
    }catch(reason){setError(reason instanceof Error?reason.message:"Moderation queue could not load.");}
    finally{setLoading(false)}
  },[]);
  useEffect(()=>{void load()},[load]);

  const decide=async(report:Report,decision:"DISMISS"|"HIDE_POST")=>{
    const message=decision==="HIDE_POST"?"Hide this post from the community? All open reports for this post will be marked resolved.":"Dismiss this report without hiding the post?";
    if(!window.confirm(message))return;
    const key=report.postId+":"+report.reporterId;setBusy(key);setError("");setNotice("");
    try{
      const response=await fetch("/api/admin/community/reports",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({postId:report.postId,reporterId:report.reporterId,decision})});
      const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Moderation decision could not be saved.");
      setNotice(decision==="HIDE_POST"?"Post hidden. All reports for it were resolved.":"Report dismissed.");
      if(decision==="HIDE_POST")setReports(current=>current.filter(item=>item.postId!==report.postId));
      else setReports(current=>current.filter(item=>item.postId!==report.postId||item.reporterId!==report.reporterId));
    }catch(reason){setError(reason instanceof Error?reason.message:"Moderation decision could not be saved.");}
    finally{setBusy("")}
  };

  return <main className="moderation-shell">
    <header className="moderation-top"><Link href="/community" className="moderation-brand"><span>S</span> setta.</Link><div className="moderation-nav-links"><Link href="/moderation/messages">Message reports</Link><Link href="/workspace" className="moderation-back"><ArrowLeft size={14}/> Workspace</Link></div></header>
    <section className="moderation-content">
      <div className="moderation-heading"><div><span>TRUST & SAFETY</span><h1>Community moderation<span>.</span></h1><p>Review member reports and take action on community posts.</p></div><button onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
      {error&&<div className="moderation-alert moderation-error">{error}</div>}
      {notice&&<div className="moderation-alert">{notice}</div>}
      {forbidden?<div className="moderation-empty"><ShieldAlert size={25}/><strong>Moderator access required</strong><p>This area is restricted to addresses listed in the server-side SETTA_ADMIN_EMAILS allowlist.</p></div>
      :loading?<div className="moderation-empty">Loading open reports…</div>
      :reports.length===0?<div className="moderation-empty"><Check size={25}/><strong>No open reports</strong><p>New community reports will appear here for review.</p></div>
      :<div className="moderation-list">{reports.map(report=><article className="moderation-report" key={report.postId+":"+report.reporterId}>
        <div className="moderation-report-top"><span className="moderation-reason">{reasonLabels[report.reason]||report.reason}</span><time>{new Date(report.reportedAt).toLocaleString()}</time></div>
        <blockquote>{report.postBody}</blockquote>
        <div className="moderation-report-meta"><span>Creator: <b>{report.authorName}</b> (@{report.authorUsername})</span><span>Reported by: <b>{report.reporterName||"Setta member"}</b></span></div>
        {report.details&&<p className="moderation-details">“{report.details}”</p>}
        <div className="moderation-report-actions"><button onClick={()=>void decide(report,"DISMISS")} disabled={busy===report.postId+":"+report.reporterId}>Dismiss report</button><button className="moderation-hide" onClick={()=>void decide(report,"HIDE_POST")} disabled={busy===report.postId+":"+report.reporterId}><EyeOff size={14}/>{busy===report.postId+":"+report.reporterId?"Saving…":"Hide post"}</button></div>
      </article>)}</div>}
      <p className="moderation-footnote">Every decision is recorded in the admin audit log. Hiding a post removes it from feeds and blocks further comments, reactions and reports; the creator’s original content remains stored for audit purposes.</p>
    </section>
  </main>;
}
