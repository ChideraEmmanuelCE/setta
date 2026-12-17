import { auth } from "@/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignInForm } from "./sign-in-form";
import { getAccountReadiness } from "@/lib/auth/readiness";

export default async function SignInPage() {
  const readiness = getAccountReadiness();
  const session = readiness.ready ? await auth() : null;
  if (session?.user) redirect("/battles");
  const googleReady = Boolean(process.env.DATABASE_URL && process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

  return <main className="auth-shell">
    <header className="auth-nav"><Link href="/" className="public-match-brand"><span>S</span> Setta</Link><span>ACCOUNT ACCESS</span></header>
    <section className="auth-main">
      <div className="auth-kicker">YOUR SETTA ACCOUNT</div>
      <h1>Good to have<br/><em>you here.</em></h1>
      <p>Sign in to join battles, play launch games and keep your creator profile and progression connected.</p>
      {readiness.ready ? <SignInForm googleReady={googleReady}/> : <div className="auth-error" role="status">{readiness.message}</div>}
      <div className="auth-switch">New to Setta? <Link href="/sign-up">Create an account</Link></div>
      <small className="auth-note">Setta launch games award non-cash XP. Token-based play and cash payouts are not enabled.</small>
    </section>
    <footer className="auth-footer"><Link href="/">Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>;
}
