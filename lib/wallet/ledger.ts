import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { walletLedgerEntries, walletTransactions, wallets } from "@/lib/db/schema";

export type WalletBalanceType = "PLAYABLE_TOKENS" | "WITHDRAWABLE";
export type LedgerDirection = "DEBIT" | "CREDIT";
export type WalletLedgerInput = {
  userId: string | null;
  accountCode: string;
  balanceType: WalletBalanceType;
  direction: LedgerDirection;
  amount: number;
  currency: string;
};
export type WalletTransactionInput = {
  idempotencyKey: string;
  referenceType: string;
  referenceId?: string;
  description: string;
  entries: WalletLedgerInput[];
};

function assertBalanced(entries: WalletLedgerInput[]) {
  if (entries.length < 2) throw new Error("A wallet transaction requires at least two ledger entries.");
  const totals = new Map<string, { debit: number; credit: number; count: number }>();
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry.amount) || entry.amount <= 0) throw new Error("Ledger amounts must be positive safe integers.");
    if (!/^[A-Z]{3}$/.test(entry.currency)) throw new Error("Ledger currency must be a three-letter code.");
    if (!/^[A-Z0-9_]{1,32}$/.test(entry.accountCode)) throw new Error("Ledger account codes must be uppercase identifiers.");
    if (entry.balanceType !== "PLAYABLE_TOKENS" && entry.balanceType !== "WITHDRAWABLE") throw new Error("Unsupported wallet balance type.");
    if (entry.direction !== "DEBIT" && entry.direction !== "CREDIT") throw new Error("Unsupported ledger direction.");
    if (entry.userId !== null && !entry.userId.trim()) throw new Error("Ledger user IDs cannot be blank.");
    // Token units and fiat minor units are separate accounting assets, even when
    // both carry the same ISO currency label for reporting.
    const ledgerKey = `${entry.balanceType}:${entry.currency}`;
    const total = totals.get(ledgerKey) ?? { debit: 0, credit: 0, count: 0 };
    total[entry.direction === "DEBIT" ? "debit" : "credit"] += entry.amount;
    if (!Number.isSafeInteger(total.debit) || !Number.isSafeInteger(total.credit)) {
      throw new Error("Ledger totals exceed the supported safe-integer range.");
    }
    total.count += 1;
    totals.set(ledgerKey, total);
  }
  for (const [ledgerKey, total] of totals) {
    if (total.count < 2 || total.debit <= 0 || total.debit !== total.credit) {
      throw new Error(`Ledger entries are not balanced for ${ledgerKey}.`);
    }
  }
}

export async function postWalletTransaction(input: WalletTransactionInput) {
  if (!db) throw new Error("Database is not configured.");
  if (typeof input.idempotencyKey !== "string" || !input.idempotencyKey.trim() || input.idempotencyKey.length > 96) {
    throw new Error("A valid idempotency key is required.");
  }
  if (typeof input.referenceType !== "string" || !/^[A-Z][A-Z0-9_]{0,31}$/.test(input.referenceType)) {
    throw new Error("A valid uppercase transaction reference type is required.");
  }
  if (input.referenceId !== undefined && (typeof input.referenceId !== "string" || input.referenceId.length > 96)) {
    throw new Error("Transaction reference IDs must be 96 characters or fewer.");
  }
  if (typeof input.description !== "string" || !input.description.trim() || input.description.length > 160) {
    throw new Error("A transaction description of 1–160 characters is required.");
  }
  if (!Array.isArray(input.entries)) throw new Error("Ledger entries must be provided as an array.");
  assertBalanced(input.entries);

  return db.transaction(async (tx) => {
    const [created] = await tx.insert(walletTransactions).values({
      idempotencyKey: input.idempotencyKey,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      description: input.description,
      status: "POSTED",
    }).onConflictDoNothing().returning();

    if (!created) {
      const [existing] = await tx.select().from(walletTransactions)
        .where(eq(walletTransactions.idempotencyKey, input.idempotencyKey)).limit(1);
      if (!existing) throw new Error("The idempotent wallet transaction could not be retrieved.");
      const existingEntries = await tx.select({
        userId: walletLedgerEntries.userId,
        accountCode: walletLedgerEntries.accountCode,
        balanceType: walletLedgerEntries.balanceType,
        direction: walletLedgerEntries.direction,
        amount: walletLedgerEntries.amount,
        currency: walletLedgerEntries.currency,
      }).from(walletLedgerEntries).where(eq(walletLedgerEntries.transactionId, existing.id));
      const canonicalEntries = (entries: Array<{
        userId: string | null;
        accountCode: string;
        balanceType: string;
        direction: string;
        amount: number;
        currency: string;
      }>) => entries
        .map((entry) => JSON.stringify([entry.userId, entry.accountCode, entry.balanceType, entry.direction, entry.amount, entry.currency]))
        .sort()
        .join("|");
      const sameTransaction = existing.referenceType === input.referenceType
        && (existing.referenceId ?? null) === (input.referenceId ?? null)
        && existing.description === input.description
        && canonicalEntries(existingEntries) === canonicalEntries(input.entries);
      if (!sameTransaction) throw new Error("This idempotency key was already used for a different wallet transaction.");
      return { transaction: existing, replayed: true };
    }

    await tx.insert(walletLedgerEntries).values(input.entries.map((entry, index) => ({
      transactionId: created.id,
      userId: entry.userId,
      accountCode: entry.accountCode,
      balanceType: entry.balanceType,
      direction: entry.direction,
      amount: entry.amount,
      currency: entry.currency,
      idempotencyKey: `${input.idempotencyKey}:${index}`,
    })));

    const balanceDeltas = new Map<string, { userId: string; balanceType: WalletBalanceType; currency: string; delta: number }>();
    for (const entry of input.entries) {
      if (!entry.userId) continue;
      const key = `${entry.userId}:${entry.balanceType}:${entry.currency}`;
      const current = balanceDeltas.get(key) ?? { userId: entry.userId, balanceType: entry.balanceType, currency: entry.currency, delta: 0 };
      current.delta += entry.direction === "CREDIT" ? entry.amount : -entry.amount;
      if (!Number.isSafeInteger(current.delta)) throw new Error("Wallet balance change exceeds the supported safe-integer range.");
      balanceDeltas.set(key, current);
    }

    for (const change of balanceDeltas.values()) {
      if (change.delta === 0) continue;
      const [updated] = change.balanceType === "PLAYABLE_TOKENS"
        ? await tx.update(wallets).set({
            playableTokenBalance: sql`${wallets.playableTokenBalance} + ${change.delta}`,
            updatedAt: new Date(),
          }).where(and(
            eq(wallets.userId, change.userId),
            eq(wallets.currency, change.currency),
            ...(change.delta < 0 ? [gte(wallets.playableTokenBalance, -change.delta)] : []),
          )).returning({ userId: wallets.userId })
        : await tx.update(wallets).set({
            withdrawableBalanceMinor: sql`${wallets.withdrawableBalanceMinor} + ${change.delta}`,
            updatedAt: new Date(),
          }).where(and(
            eq(wallets.userId, change.userId),
            eq(wallets.currency, change.currency),
            ...(change.delta < 0 ? [gte(wallets.withdrawableBalanceMinor, -change.delta)] : []),
          )).returning({ userId: wallets.userId });
      if (!updated) throw new Error("Wallet balance is missing, currency does not match, or the debit exceeds the available balance.");
    }

    return { transaction: created, replayed: false };
  });
}
