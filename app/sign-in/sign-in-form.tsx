"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { ArrowRight, LoaderCircle } from "lucide-react";

export function SignInForm({googleReady}:{googleReady:boolean}){
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(busy)return;
    setBusy(true);setError("");
    try{
      const result=await signIn("credentials",{email:email.trim().toLowerCase(),password,redirect:false,callbackUrl:"/battles"});
      if(!result||result.error)throw new Error("We couldn't sign you in. Check your email and password, then try again.");
      window.location.assign(result.url||"/battles");
    }catch(reason){setError(reason instanceof Error?reason.message:"Unable to sign in. Please try again.");setBusy(false)}
  };
  return <div className="auth-form-wrap">
    <form className="auth-form" onSubmit={submit}>
      <label>Email address<input type="email" autoComplete="email" inputMode="email" value={email} onChange={event=>setEmail(event.target.value)} required maxLength={254} placeholder="you@example.com"/></label>
      <label>Password<input type="password" autoComplete="current-password" value={password} onChange={event=>setPassword(event.target.value)} required minLength={8} maxLength={72} placeholder="Enter your password"/></label>
      {error&&<p className="auth-error" role="alert">{error}</p>}
      <button className="auth-primary" type="submit" disabled={busy||!email.trim()||password.length<8}>{busy?<><LoaderCircle size={15}/> Signing in…</>:<>Sign in <ArrowRight size={15}/></>}</button>
    </form>
    {googleReady&&<><div className="auth-divider"><span/>OR<span/></div><button className="auth-secondary" type="button" disabled={busy} onClick={()=>void signIn("google",{callbackUrl:"/battles"})}>Continue with Google</button></>}
  </div>;
}
