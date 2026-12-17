"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { readJsonResponse } from "@/lib/client/read-json-response";

type RegisterResponse = { created?: boolean; error?: string };

export function SignUpForm(){
  const [displayName,setDisplayName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(busy)return;
    setBusy(true);setError("");
    try{
      const response=await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},cache:"no-store",body:JSON.stringify({displayName:displayName.trim(),email:email.trim().toLowerCase(),password})});
      const payload=await readJsonResponse<RegisterResponse>(response);
      if(!response.ok)throw new Error(payload.error||"Your account could not be created. Please try again.");
      const result=await signIn("credentials",{email:email.trim().toLowerCase(),password,redirect:false,callbackUrl:"/battles"});
      if(!result||result.error)throw new Error("Your account was created, but automatic sign-in failed. Please use the sign-in page.");
      window.location.assign(result.url||"/battles");
    }catch(reason){setError(reason instanceof Error?reason.message:"Your account could not be created. Please try again.");setBusy(false)}
  };
  return <form className="auth-form" onSubmit={submit}>
    <label>Display name<input value={displayName} onChange={event=>setDisplayName(event.target.value)} required minLength={1} maxLength={48} autoComplete="name" placeholder="How should we call you?"/></label>
    <label>Email address<input type="email" inputMode="email" value={email} onChange={event=>setEmail(event.target.value)} required maxLength={254} autoComplete="email" placeholder="you@example.com"/></label>
    <label>Password<input type="password" value={password} onChange={event=>setPassword(event.target.value)} required minLength={8} maxLength={72} autoComplete="new-password" placeholder="At least 8 characters"/></label>
    {error&&<p className="auth-error" role="alert">{error}</p>}
    <button className="auth-primary" type="submit" disabled={busy||!displayName.trim()||!email.trim()||password.length<8}>{busy?<><LoaderCircle size={15}/> Creating account…</>:<>Create account <ArrowRight size={15}/></>}</button>
  </form>;
}
