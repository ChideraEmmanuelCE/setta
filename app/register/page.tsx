import { auth, signIn } from "@/auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { UserRoundPlus } from "lucide-react";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const params = await searchParams;
  const returnTo = typeof params.callbackUrl === "string" && params.callbackUrl.startsWith("/") && !params.callbackUrl.startsWith("//") ? params.callbackUrl : "/workspace";
  const session = await auth();
  if (session?.user) redirect(returnTo);
  const googleReady = Boolean(process.env.DATABASE_URL && process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

  return (
    <main className="invite-page">
      <header className="invite-nav">
        <Link href="/" className="invite-brand"><span className="invite-mark">S</span> setta<span>.</span></Link>
        <span className="invite-preview">CREATE ACCOUNT</span>
      </header>
      <section className="invite-main">
        <div className="invite-content">
          <div className="invite-icon"><UserRoundPlus size={25}/></div>
          <div className="invite-kicker"><span/> JOIN SETTA</div>
          <h1>Your game<br/><em>starts here.</em></h1>
          <p className="invite-description">Create your Setta account to save your progress and claim eligible promotional credits. Promotional credits are not cash and cannot be withdrawn.</p>
          {googleReady ? (
            <form action={async () => { "use server"; await signIn("google", { redirectTo: returnTo }); }}>
              <button className="invite-cta" type="submit">Create account with Google</button>
            </form>
          ) : (
            <div className="demo-note">ACCOUNT SETUP REQUIRED · Add Neon DATABASE_URL and Google OAuth credentials to enable account access.</div>
          )}
          <p className="invite-description">Already have an account? <Link href={`/sign-in?callbackUrl=${encodeURIComponent(returnTo)}`}>Sign in</Link></p>
          <div className="invite-facts"><span>Secure sign-in through Google</span><span>Setta does not store your Google password.</span></div>
        </div>
      </section>
    </main>
  );
}
