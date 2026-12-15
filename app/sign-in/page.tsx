import { auth, signIn } from "@/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

export default async function SignInPage() {
  const session = await auth();
  if (session?.user) redirect("/workspace");
  const googleReady = Boolean(process.env.DATABASE_URL && process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

  return (
    <main className="invite-page">
      <header className="invite-nav">
        <Link href="/" className="invite-brand"><span className="invite-mark">S</span> setta<span>.</span></Link>
        <span className="invite-preview">ACCOUNT ACCESS</span>
      </header>
      <section className="invite-main">
        <div className="invite-content">
          <div className="invite-icon"><ShieldCheck size={25}/></div>
          <div className="invite-kicker"><span/> YOUR SETTA ACCOUNT</div>
          <h1>Good to have<br/><em>you here.</em></h1>
          <p className="invite-description">Sign in to keep your creator profile, battles, and account activity connected across devices.</p>
          {googleReady ? (
            <form action={async () => { "use server"; await signIn("google", { redirectTo: "/workspace" }); }}>
              <button className="invite-cta" type="submit">Continue with Google</button>
            </form>
          ) : (
            <div className="demo-note">SIGN-IN SETUP REQUIRED · Add Neon DATABASE_URL and Google OAuth credentials to enable account access.</div>
          )}
          <div className="invite-facts"><span><ShieldCheck size={15}/> Secure sign-in through Google</span><span>Setta does not store your Google password.</span></div>
        </div>
      </section>
    </main>
  );
}
