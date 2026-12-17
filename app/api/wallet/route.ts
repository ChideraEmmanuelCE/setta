import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { walletLedgerEntries, wallets } from "@/lib/db/schema";
import { demoModeEnabled } from "@/lib/demo-store";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db && demoModeEnabled) return NextResponse.json({balance:0,wallet:{playableTokenBalance:0,withdrawableBalanceMinor:0,currency:"NGN",updatedAt:null},entries:[],reconciliation:{status:"MATCH",ledgerPlayableTokens:0,ledgerCreatorEarningsMinor:0},fundingEnabled:false,withdrawalsEnabled:false,mode:"DEMO"});\n  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  const [wallet] = await db.select({
    legacyBalance: wallets.balance,
    playableTokenBalance: wallets.playableTokenBalance,
    withdrawableBalanceMinor: wallets.withdrawableBalanceMinor,
    currency: wallets.currency,
    updatedAt: wallets.updatedAt,
  }).from(wallets).where(eq(wallets.userId, session.user.id)).limit(1);

  const ledgerTotals = await db.select({
    balanceType: walletLedgerEntries.balanceType,
    currency: walletLedgerEntries.currency,
    net: sql<number>`coalesce(sum(case when ${walletLedgerEntries.direction} = 'CREDIT' then ${walletLedgerEntries.amount} else -${walletLedgerEntries.amount} end), 0)`,
  }).from(walletLedgerEntries)
    .where(eq(walletLedgerEntries.userId, session.user.id))
    .groupBy(walletLedgerEntries.balanceType, walletLedgerEntries.currency);
  const tokenTotals = ledgerTotals.filter((item) => item.balanceType === "PLAYABLE_TOKENS");
  const expectedTokens = tokenTotals.reduce((total, item) => total + Number(item.net), 0);
  const expectedEarnings = Number(ledgerTotals.find((item) => item.balanceType === "WITHDRAWABLE" && item.currency === (wallet?.currency ?? "NGN"))?.net ?? 0);
  const walletCurrency = wallet?.currency ?? "NGN";
  const tokenCurrencyMismatch = tokenTotals.some((item) => item.currency !== walletCurrency);
  const earningsCurrencyMismatch = ledgerTotals.some((item) => item.balanceType === "WITHDRAWABLE" && item.currency !== walletCurrency);
  const reconciliationMatches = Number.isSafeInteger(expectedTokens)
    && Number.isSafeInteger(expectedEarnings)
    && expectedTokens === (wallet?.playableTokenBalance ?? 0)
    && expectedEarnings === (wallet?.withdrawableBalanceMinor ?? 0)
    && !tokenCurrencyMismatch
    && !earningsCurrencyMismatch;

  const entries = await db.select({
    id: walletLedgerEntries.id,
    accountCode: walletLedgerEntries.accountCode,
    balanceType: walletLedgerEntries.balanceType,
    direction: walletLedgerEntries.direction,
    amount: walletLedgerEntries.amount,
    currency: walletLedgerEntries.currency,
    createdAt: walletLedgerEntries.createdAt,
  }).from(walletLedgerEntries).where(eq(walletLedgerEntries.userId, session.user.id))
    .orderBy(desc(walletLedgerEntries.createdAt)).limit(50);

  return NextResponse.json({
    balance: wallet?.legacyBalance ?? 0,
    wallet: {
      playableTokenBalance: wallet?.playableTokenBalance ?? 0,
      withdrawableBalanceMinor: wallet?.withdrawableBalanceMinor ?? 0,
      currency: wallet?.currency ?? "NGN",
      updatedAt: wallet?.updatedAt ?? null,
    },
    entries,
    reconciliation: {
      status: reconciliationMatches ? "MATCH" : "MISMATCH",
      ledgerPlayableTokens: expectedTokens,
      ledgerCreatorEarningsMinor: expectedEarnings,
    },
    fundingEnabled: false,
    withdrawalsEnabled: false,
  }, { headers: { "Cache-Control": "no-store" } });
}

// Deposits, withdrawals and balance adjustments intentionally have no public endpoint.
// Wallet credits and debits must be posted through the server-side double-entry ledger.
