import Link from "next/link";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { SignUpForm } from "./sign-up-form";
import { getAccountReadiness } from "@/lib/auth/readiness";

export default async function SignUpPage(){
  const readiness = getAccountReadiness();
  const session = readiness.ready ? await auth() : null;
  if(session?.user)redirect("/battles");
  return <main className="auth-shell">
    <header className="auth-nav"><Link href="/" className="public-match-brand"><span>S</span> Setta</Link><span>CREATE ACCOUNT</span></header>
    <section className="auth-main">
      <div className="auth-kicker">JOIN THE COMMUNITY</div>
      <h1>Your game.<br/><em>Your people.</em></h1>
      <p>Create your Setta account to host battles, play the launch games and build your public creator profile.</p>
      {readiness.ready ? <SignUpForm/> : <div className="auth-error" role="status">{readiness.message}</div>}
      <div className="auth-switch">Already have an account? <Link href="/sign-in">Sign in</Link></div>
      <small className="auth-note">Your Setta XP is progression-only and has no cash value.</small>
    </section>
    <footer className="auth-footer"><Link href="/">Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
