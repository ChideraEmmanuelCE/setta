import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CheckCircle2, CircleDashed, Database, Fingerprint, Radio, Video } from "lucide-react";
import { db } from "@/lib/db";
import { demoModeEnabled } from "@/lib/demo-store";

type Provider = {name:string;purpose:string;variables:string[];ready:boolean;statusLabel:string;detail:string;icon:"database"|"auth"|"live"|"video"};
export default function IntegrationsPage(){
  const providers:Provider[]=[
    {name:"Neon PostgreSQL",purpose:"Persistent accounts, creator profiles, battles, game history and wallet ledger.",variables:["DATABASE_URL"],ready:!!db,statusLabel:db?"CONFIGURED":"AWAITING OWNER KEY",detail:db?"Database connection is configured.":"No database connection. Demo data is temporary and held in server memory.",icon:"database"},
    {name:"Auth.js + Google OAuth",purpose:"Secure sessions, email/password accounts and optional Google sign-in.",variables:["AUTH_SECRET","AUTH_GOOGLE_ID","AUTH_GOOGLE_SECRET"],ready:!!process.env.AUTH_SECRET&&!!process.env.DATABASE_URL&&!!process.env.AUTH_GOOGLE_ID&&!!process.env.AUTH_GOOGLE_SECRET,statusLabel:process.env.AUTH_SECRET&&process.env.DATABASE_URL&&process.env.AUTH_GOOGLE_ID&&process.env.AUTH_GOOGLE_SECRET?"CONFIGURED":"AWAITING OWNER KEY",detail:process.env.AUTH_GOOGLE_ID&&process.env.AUTH_GOOGLE_SECRET?"Google OAuth credentials are present.":"Google sign-in activates when the database and owner-controlled OAuth credentials are configured.",icon:"auth"},
    {name:"Sportmonks Football",purpose:"Verified in-play football fixtures, score updates and match clock.",variables:["SPORTMONKS_API_TOKEN"],ready:!!process.env.SPORTMONKS_API_TOKEN,statusLabel:process.env.SPORTMONKS_API_TOKEN?"CONFIGURED":"AWAITING OWNER KEY",detail:process.env.SPORTMONKS_API_TOKEN?"A server-side token is present.":"Live scores remain disconnected. Setta does not substitute fabricated fixtures.",icon:"live"},
    {name:"LiveKit WebRTC",purpose:"Live audio/video publishing, remote participant tracks and room media.",variables:["LIVEKIT_URL","LIVEKIT_API_KEY","LIVEKIT_API_SECRET"],ready:false,statusLabel:"IMPLEMENTATION PENDING",detail:process.env.LIVEKIT_URL&&process.env.LIVEKIT_API_KEY&&process.env.LIVEKIT_API_SECRET?"Credentials are present, but the LiveKit token endpoint and client-side room integration still need implementation and testing.":"Room chat, synchronized game rounds and local camera/microphone testing work separately; remote video requires the owner's LiveKit project and a client integration.",icon:"video"},
  ];
  const Icon=({kind}:{kind:Provider["icon"]})=>kind==="database"?<Database size={19}/>:kind==="auth"?<Fingerprint size={19}/>:kind==="live"?<Radio size={19}/>:<Video size={19}/>;
  return <main className="integrations-shell">
    <header className="integrations-nav"><Link href="/" className="public-match-brand"><span>S</span> Setta</Link><Link href="/battles"><ArrowLeft size={14}/> Back to battles</Link></header>
    <section className="integrations-main">
      <span className="integrations-kicker">SETTA · SYSTEM SETUP</span>
      <h1>Provider <em>connections.</em></h1>
      <p className="integrations-intro">A transparent checklist of the external services Setta can use. The application can be reviewed in demo mode before any provider account or private key is handed over.</p>
      <div className="integrations-mode"><span>{demoModeEnabled?"DEVELOPMENT MODE":"APPLICATION MODE"}</span><strong>{demoModeEnabled?"Local demo backend is active":"Persistent service configuration"}</strong><p>{demoModeEnabled?"Accounts, game results and battle rooms are temporary process-memory data. They reset when the server restarts.":"The status below reflects server configuration, not a guarantee that an external provider is healthy."}</p></div>
      <div className="integrations-list">{providers.map(provider=><article className="integration-card" key={provider.name}>
        <div className="integration-icon"><Icon kind={provider.icon}/></div>
        <div className="integration-copy"><div className="integration-title"><h2>{provider.name}</h2><span className={provider.ready?"integration-ready":"integration-pending"}>{provider.ready?<CheckCircle2 size={13}/>:<CircleDashed size={13}/>} {provider.statusLabel}</span></div>
          <p>{provider.purpose}</p><small>{provider.detail}</small><div className="integration-vars">{provider.variables.map(variable=><code key={variable}>{variable}</code>)}</div>
        </div>
      </article>)}</div>
      <section className="integration-ownership"><h2>Who should own these accounts?</h2><p>The business owner should create and retain ownership of Neon, Google Cloud, Sportmonks and LiveKit accounts. A developer can be invited with the minimum role needed to configure the integration. Setta only needs the server-side credentials listed above; never put private secrets in browser code, Git commits or chat.</p><p>Before handing over keys, agree who pays provider invoices, who can rotate or revoke credentials, and who keeps access if the development relationship ends.</p></section>
      <div className="integrations-foot"><Link href="/studio">Creator studio <ArrowUpRight size={14}/></Link><span>Payments, deposits and withdrawals remain disabled.</span></div>
    </section>
  </main>;
}
