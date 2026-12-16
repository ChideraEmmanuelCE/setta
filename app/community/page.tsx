"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession, signIn } from "next-auth/react";
import { ArrowLeft, ArrowUpRight, Heart, MessageCircle, RefreshCw, Send, Share2, Trash2, Users, Flag, X } from "lucide-react";

type FeedPost = {
  id:string; body:string; createdAt:string; authorId:string; username:string;
  displayName:string; category:string; reactionCount:number; commentCount:number; isReacted:boolean;
};
type FeedComment = {id:string;body:string;createdAt:string;displayName:string};

export default function CommunityPage(){
  const {data:session,status}=useSession();
  const [posts,setPosts]=useState<FeedPost[]>([]);
  const [body,setBody]=useState("");
  const [loading,setLoading]=useState(true);
  const [nextCursor,setNextCursor]=useState<string|null>(null);
  const [hasMore,setHasMore]=useState(false);
  const [loadingMore,setLoadingMore]=useState(false);
  const [sending,setSending]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busyReaction,setBusyReaction]=useState("");
  const [commentPost,setCommentPost]=useState("");
  const [comments,setComments]=useState<Record<string,FeedComment[]>>({});
  const [commentDrafts,setCommentDrafts]=useState<Record<string,string>>({});
  const [commentBusy,setCommentBusy]=useState("");
  const [reportTarget,setReportTarget]=useState<FeedPost|null>(null);
  const [reportReason,setReportReason]=useState("SPAM");
  const [reportDetails,setReportDetails]=useState("");
  const [reportBusy,setReportBusy]=useState(false);

  const loadFeed=useCallback(async()=>{
    if(status!=="authenticated"){setLoading(false);return}
    setLoading(true);setError("");
    try{
      const response=await fetch("/api/community/feed",{cache:"no-store"});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"Community feed could not load.");
      setPosts(Array.isArray(payload.posts)?payload.posts:[]);setNextCursor(payload.nextCursor||null);setHasMore(Boolean(payload.hasMore));
    }catch(reason){setError(reason instanceof Error?reason.message:"Community feed could not load.");}
    finally{setLoading(false)}
  },[status]);
  useEffect(()=>{void loadFeed()},[loadFeed]);

  const loadMore=async()=>{
    if(!nextCursor||loadingMore)return;setLoadingMore(true);
    try{
      const response=await fetch("/api/community/feed?before="+encodeURIComponent(nextCursor),{cache:"no-store"});
      const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Older updates could not load.");
      const older=Array.isArray(payload.posts)?payload.posts as FeedPost[]:[];
      setPosts(current=>{const ids=new Set(current.map(post=>post.id));return [...current,...older.filter(post=>!ids.has(post.id))]});
      setNextCursor(payload.nextCursor||null);setHasMore(Boolean(payload.hasMore));
    }catch(reason){setError(reason instanceof Error?reason.message:"Older updates could not load.");}
    finally{setLoadingMore(false)}
  };

  const publish=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(!body.trim())return;
    setSending(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/community/feed",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body})});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"Your update could not be published.");
      setBody("");setNotice("Your update is live for eligible followers.");await loadFeed();
    }catch(reason){setError(reason instanceof Error?reason.message:"Your update could not be published.");}
    finally{setSending(false)}
  };

  const toggleReaction=async(post:FeedPost)=>{
    if(busyReaction)return;setBusyReaction(post.id);
    try{
      const response=await fetch("/api/community/posts/"+post.id+"/reaction",{method:post.isReacted?"DELETE":"POST"});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"Reaction could not be saved.");
      setPosts(current=>current.map(item=>item.id===post.id?{...item,isReacted:payload.isReacted,reactionCount:Number(payload.reactionCount)||0}:item));
    }catch(reason){setError(reason instanceof Error?reason.message:"Reaction could not be saved.");}
    finally{setBusyReaction("")}
  };

  const toggleComments=async(postId:string)=>{
    if(commentPost===postId){setCommentPost("");return}
    setCommentPost(postId);
    try{
      const response=await fetch("/api/community/posts/"+postId+"/comments",{cache:"no-store"});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"Comments could not load.");
      setComments(current=>({...current,[postId]:Array.isArray(payload.comments)?payload.comments:[]}));
    }catch(reason){setError(reason instanceof Error?reason.message:"Comments could not load.");}
  };

  const sendComment=async(postId:string,event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();const text=(commentDrafts[postId]||"").trim();if(!text)return;
    setCommentBusy(postId);setError("");
    try{
      const response=await fetch("/api/community/posts/"+postId+"/comments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({body:text})});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"Comment could not be sent.");
      setComments(current=>({...current,[postId]:[...(current[postId]||[]),payload.comment]}));
      setCommentDrafts(current=>({...current,[postId]:""}));
    }catch(reason){setError(reason instanceof Error?reason.message:"Comment could not be sent.");}
    finally{setCommentBusy("")}
  };

  const submitReport=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(!reportTarget||reportBusy)return;setReportBusy(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/community/posts/"+reportTarget.id+"/report",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason:reportReason,details:reportDetails})});
      const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Report could not be submitted.");
      setNotice("Thanks. Your report has been recorded for review.");setReportTarget(null);setReportDetails("");
    }catch(reason){setError(reason instanceof Error?reason.message:"Report could not be submitted.");}
    finally{setReportBusy(false)}
  };

  const deletePost=async(postId:string)=>{
    if(!window.confirm("Delete this creator update? Its comments and reactions will also be removed."))return;
    try{
      const response=await fetch("/api/community/feed",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:postId})});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"Post could not be deleted.");
      setPosts(current=>current.filter(post=>post.id!==postId));setNotice("Your update was deleted.");
    }catch(reason){setError(reason instanceof Error?reason.message:"Post could not be deleted.");}
  };

  const share=async(post:FeedPost)=>{
    const url=window.location.origin+"/creator/"+encodeURIComponent(post.username);
    try{if(navigator.share)await navigator.share({title:"Setta creator update",text:post.body,url});else{await navigator.clipboard.writeText(post.body+" "+url);setNotice("Update link copied.");}}
    catch(reason){if(reason instanceof Error&&reason.name==="AbortError")return;setError("This update could not be shared on this device.");}
  };

  if(status==="loading")return <main className="community-shell"><div className="community-loading">Opening your community…</div></main>;
  if(status!=="authenticated")return <main className="community-shell"><div className="community-access"><span>SETTA COMMUNITY</span><h1>Your creator circle starts here.</h1><p>Sign in to follow creators, see their updates and join the conversation.</p><button onClick={()=>signIn("google",{callbackUrl:"/community"})}>Sign in to continue <ArrowUpRight size={15}/></button></div></main>;

  return <main className="community-shell">
    <header className="community-topbar"><Link href="/workspace" className="community-brand"><span>S</span> setta.</Link><Link href="/workspace" className="community-back"><ArrowLeft size={14}/> Workspace</Link></header>
    <div className="community-layout">
      <section className="community-main">
        <div className="community-heading"><div><span>YOUR CREATOR CIRCLE</span><h1>Community feed<span>.</span></h1><p>Updates from creators you follow, in one place.</p></div><button className="community-refresh" onClick={()=>void loadFeed()} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
        {error&&<div className="community-alert community-error">{error}</div>}
        {notice&&<div className="community-alert community-success">{notice}</div>}
        <form className="community-composer" onSubmit={publish}>
          <div className="community-composer-head"><span className="community-avatar">S</span><div><strong>Share an update</strong><small>Visible to followers while your profile and activity are public.</small></div></div>
          <textarea value={body} onChange={event=>setBody(event.target.value)} maxLength={500} rows={4} placeholder="What’s happening with you or your next battle?" aria-label="Write a creator update"/>
          <div className="community-composer-footer"><small>{body.length}/500 · Text updates only</small><button type="submit" disabled={sending||!body.trim()}><Send size={14}/>{sending?"Publishing…":"Publish update"}</button></div>
        </form>
        <div className="community-feed-heading"><div><span>THE LATEST</span><strong>Creator updates</strong></div><small>{posts.length} posts loaded</small></div>
        {loading?<div className="community-empty">Loading updates from your creator circle…</div>
        :posts.length===0?<div className="community-empty"><Users size={24}/><strong>Your feed is ready when you are.</strong><p>Follow public creators from Discover to see their updates here. Your own updates will also appear here.</p><Link href="/workspace">Discover creators <ArrowUpRight size={14}/></Link></div>
        :<div className="community-post-list">{posts.map(post=><article className="community-post" key={post.id}>
          <div className="community-post-head"><Link href={"/creator/"+encodeURIComponent(post.username)} className="community-author-avatar">{post.displayName.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join("").toUpperCase()}</Link><div className="community-author"><Link href={"/creator/"+encodeURIComponent(post.username)}>{post.displayName}</Link><small>@{post.username} · {post.category}</small></div><time>{new Date(post.createdAt).toLocaleDateString(undefined,{day:"numeric",month:"short"})}</time></div>
          <p className="community-post-body">{post.body}</p>
          <div className="community-post-actions"><button className={post.isReacted?"is-liked":""} onClick={()=>void toggleReaction(post)} disabled={busyReaction===post.id}><Heart size={15} fill={post.isReacted?"currentColor":"none"}/>{post.reactionCount.toLocaleString()} <span>Like</span></button><button onClick={()=>void toggleComments(post.id)}><MessageCircle size={15}/><span>{commentPost===post.id?"Hide comments":"Comments"}</span></button><button onClick={()=>void share(post)}><Share2 size={15}/><span>Share</span></button>{post.authorId!==session?.user?.id&&<button onClick={()=>{setReportTarget(post);setReportReason("SPAM");setReportDetails("");}}><Flag size={14}/><span>Report</span></button>}{post.authorId===session?.user?.id&&<button className="community-delete" onClick={()=>void deletePost(post.id)}><Trash2 size={14}/><span>Delete</span></button>}</div>
          {commentPost===post.id&&<div className="community-comments"><div className="community-comments-list">{(comments[post.id]||[]).map(comment=><div className="community-comment" key={comment.id}><strong>{comment.displayName}</strong><p>{comment.body}</p><small>{new Date(comment.createdAt).toLocaleString()}</small></div>)}{(comments[post.id]||[]).length===0&&<small className="community-no-comments">No comments yet. Start the conversation.</small>}</div><form onSubmit={event=>void sendComment(post.id,event)}><input value={commentDrafts[post.id]||""} onChange={event=>setCommentDrafts(current=>({...current,[post.id]:event.target.value}))} maxLength={300} placeholder="Write a comment…" aria-label="Write a comment"/><button type="submit" disabled={commentBusy===post.id||!(commentDrafts[post.id]||"").trim()}><Send size={14}/></button></form></div>}
        </article>)}</div>}{!loading&&posts.length>0&&hasMore&&<button className="community-load-more" onClick={()=>void loadMore()} disabled={loadingMore}>{loadingMore?"Loading older updates…":"Load older updates"} <ArrowUpRight size={14}/></button>}
      </section>
      <aside className="community-aside"><div><span>STAY IN THE LOOP</span><h2>Follow creators you care about.</h2><p>Your feed only includes updates from public creators you follow, plus your own posts.</p><Link href="/workspace">Explore creators <ArrowUpRight size={14}/></Link></div><div><span>YOUR PRIVACY</span><p>Creators who hide activity or switch their profile private are removed from the feed. Posts, likes and comments are only available to the author and their followers.</p><Link href="/studio">Manage creator profile <ArrowUpRight size={14}/></Link></div></aside>
    </div>
    {reportTarget&&<div className="community-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setReportTarget(null);}}><section className="community-report-modal" role="dialog" aria-modal="true" aria-labelledby="community-report-title"><div className="community-report-head"><div><span>COMMUNITY SAFETY</span><h2 id="community-report-title">Report this update</h2></div><button type="button" onClick={()=>setReportTarget(null)} aria-label="Close report dialog"><X size={17}/></button></div><p>Tell us why this creator update should be reviewed. Reports are private.</p><form onSubmit={event=>void submitReport(event)}><label htmlFor="community-report-reason">Reason</label><select id="community-report-reason" value={reportReason} onChange={event=>setReportReason(event.target.value)}><option value="SPAM">Spam or misleading content</option><option value="HARASSMENT">Harassment or bullying</option><option value="HATE">Hateful or abusive content</option><option value="IMPERSONATION">Impersonation</option><option value="OTHER">Something else</option></select><label htmlFor="community-report-details">Additional context <span>(optional)</span></label><textarea id="community-report-details" value={reportDetails} onChange={event=>setReportDetails(event.target.value)} maxLength={240} rows={3} placeholder="Add details that may help a review…"/><div className="community-report-footer"><small>{reportDetails.length}/240</small><button type="button" onClick={()=>setReportTarget(null)}>Cancel</button><button type="submit" disabled={reportBusy}>{reportBusy?"Sending…":"Submit report"}</button></div></form></section></div>}
    <footer className="community-footer"><span>SETTA COMMUNITY</span><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
