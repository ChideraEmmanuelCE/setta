import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { walletLedgerEntries, wallets } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!db) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  const [wallet] = await db.select({
    legacyBalance: wallets.balance,
    playableTokenBalance: wallets.playableTokenBalance,
    withdrawableBalanceMinor: wallets.withdrawableBalanceMinor,
    currency: wallets.currency,
    updatedAt: wallets.updatedAt,
  }).from(wallets).where(eq(wallets.userId, session.user.id)).limit(1);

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
    fundingEnabled: false,
    withdrawalsEnabled: false,
  }, { headers: { "Cache-Control": "no-store" } });
}

// Deposits, withdrawals and balance adjustments intentionally have no public endpoint.
// Wallet credits and debits must be posted through the server-side double-entry ledger.
