"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowUpRight, Clock3, Coins, CreditCard, LockKeyhole, Wallet as WalletIcon } from "lucide-react";

type WalletData = {
  wallet:{playableTokenBalance:number;withdrawableBalanceMinor:number;currency:string;updatedAt:string|null};
  entries:{id:string;accountCode:string;balanceType:string;direction:string;amount:number;currency:string;createdAt:string}[];
  fundingEnabled:boolean;
  withdrawalsEnabled:boolean;
  reconciliation:{status:"MATCH"|"MISMATCH";ledgerPlayableTokens:number;ledgerCreatorEarningsMinor:number};
};

export default function WalletPage(){
  const {status}=useSession();
  const [data,setData]=useState<WalletData|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  useEffect(()=>{
    if(status!=="authenticated"){setLoading(false);return}
    let active=true;
    fetch("/api/wallet",{cache:"no-store"})
      .then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Wallet could not load.");return payload})
      .then(payload=>{if(active)setData(payload)})
      .catch(reason=>{if(active)setError(reason instanceof Error?reason.message:"Wallet could not load.")})
      .finally(()=>{if(active)setLoading(false)});
    return()=>{active=false};
  },[status]);
  const formatMinor=(amount:number,currency:string)=>new Intl.NumberFormat(undefined,{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(amount/100);
  return <main className="wallet-shell">
    <header className="wallet-nav"><Link href="/" className="public-match-brand"><span>S</span> Setta</Link><Link href="/battles" className="wallet-back"><ArrowLeft size={14}/> Battles</Link></header>
    <section className="wallet-main">
      <div className="wallet-heading"><span>SETTA ACCOUNT</span><h1>Your wallet.</h1><p>View your playable token balance, creator earnings and immutable transaction history.</p></div>
      {status!=="authenticated"&&status!=="loading"?<div className="wallet-empty"><WalletIcon size={24}/><strong>Sign in to view your wallet.</strong><Link href="/sign-in">Sign in <ArrowUpRight size={14}/></Link></div>:loading?<div className="wallet-empty">Loading wallet balances…</div>:error?<div className="wallet-empty">{error}</div>:data?<>
        <div className="wallet-balance-grid">
          <article className="wallet-balance-card"><span><Coins size={15}/> PLAYABLE TOKENS</span><strong>{data.wallet.playableTokenBalance.toLocaleString()}</strong><small>Used for eligible Setta activities when token play is enabled.</small></article>
          <article className="wallet-balance-card"><span><CreditCard size={15}/> CREATOR EARNINGS</span><strong>{formatMinor(data.wallet.withdrawableBalanceMinor,data.wallet.currency)}</strong><small>Withdrawable balance is separate from playable tokens.</small></article>
        </div>
        <div className={`wallet-reconciliation ${data.reconciliation.status==="MATCH"?"is-matched":"is-mismatched"}`} role="status"><span>{data.reconciliation.status==="MATCH"?"LEDGER RECONCILED":"LEDGER CHECK REQUIRED"}</span><p>{data.reconciliation.status==="MATCH"?"Your displayed balances match the net totals in your transaction ledger.":"The displayed wallet balances do not match the ledger totals. Wallet movement is disabled while this needs investigation."}</p></div>
        <div className="wallet-controls"><div><LockKeyhole size={16}/><span><strong>Funding and withdrawals are not enabled yet.</strong><small>Payment gateway, KYC and regulatory settings must be approved before money can move.</small></span></div><button disabled>Fund wallet</button><button disabled>Withdraw</button></div>
        <section className="wallet-history"><div className="wallet-history-head"><div><span>ACCOUNT ACTIVITY</span><h2>Ledger history</h2></div><span>{data.entries.length} ENTRIES</span></div>
          {data.entries.length?<div className="wallet-entry-list">{data.entries.map(entry=><article key={entry.id}><div><strong>{entry.balanceType==="PLAYABLE_TOKENS"?"Playable tokens":"Creator earnings"}</strong><small><Clock3 size={11}/>{new Date(entry.createdAt).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})} · {entry.accountCode}</small></div><b className={entry.direction==="CREDIT"?"credit":"debit"}>{entry.direction==="CREDIT"?"+":"−"}{entry.balanceType==="PLAYABLE_TOKENS"?entry.amount.toLocaleString()+" tokens":formatMinor(entry.amount,entry.currency)}</b></article>)}</div>:<div className="wallet-empty"><WalletIcon size={22}/><strong>No ledger entries yet.</strong><p>Verified transactions will appear here once wallet funding and creator settlement are enabled.</p></div>}
        </section>
      </>:null}
      <p className="wallet-footnote">Setta keeps playable tokens separate from creator earnings. XP is not a wallet asset and has no cash value.</p>
    </section>
    <footer className="wallet-footer"><Link href="/"><ArrowLeft size={13}/> Back to Setta</Link><span>PLAY THE MOMENT. PLAY RESPONSIBLY.</span></footer>
  </main>
}
