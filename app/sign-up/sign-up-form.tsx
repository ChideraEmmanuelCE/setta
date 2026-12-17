"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { ArrowRight, LoaderCircle } from "lucide-react";

export function SignUpForm(){
  const [displayName,setDisplayName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setBusy(true);setError("");
    try{
      const response=await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({displayName,email,password})});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.error||"Your account could not be created.");
      const result=await signIn("credentials",{email,password,redirect:false,callbackUrl:"/games?game=Lucky%20Spin&welcome=1"});
      if(result?.error)throw new Error("Your account was created, but automatic sign-in failed. Please sign in.");
      window.location.assign(result?.url||"/battles");
    }catch(reason){setError(reason instanceof Error?reason.message:"Your account could not be created.");setBusy(false)}
  };
  return <form className="auth-form" onSubmit={submit}>
    <label>Display name<input value={displayName} onChange={event=>setDisplayName(event.target.value)} required minLength={1} maxLength={48} autoComplete="name" placeholder="How should we call you?"/></label>
    <label>Email address<input type="email" value={email} onChange={event=>setEmail(event.target.value)} required maxLength={254} autoComplete="email" placeholder="you@example.com"/></label>
    <label>Password<input type="password" value={password} onChange={event=>setPassword(event.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" placeholder="At least 8 characters"/></label>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <button className="auth-primary" type="submit" disabled={busy}>{busy?<><LoaderCircle size={15}/> Creating account…</>:<>Create account <ArrowRight size={15}/></>}</button>
  </form>;
}
