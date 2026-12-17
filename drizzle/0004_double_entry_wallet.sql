ALTER TABLE "wallets"
  ADD COLUMN IF NOT EXISTS "playable_token_balance" bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "withdrawable_balance_minor" bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "currency" varchar(3) NOT NULL DEFAULT 'NGN';

CREATE TABLE IF NOT EXISTS "wallet_transactions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "idempotency_key" varchar(96) NOT NULL UNIQUE,
  "reference_type" varchar(32) NOT NULL,
  "reference_id" varchar(96),
  "status" varchar(16) NOT NULL DEFAULT 'POSTED',
  "description" varchar(160) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "wallet_ledger_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "transaction_id" uuid NOT NULL REFERENCES "wallet_transactions"("id") ON DELETE RESTRICT,
  "user_id" text REFERENCES "users"("id") ON DELETE RESTRICT,
  "account_code" varchar(32) NOT NULL,
  "balance_type" varchar(24) NOT NULL CHECK ("balance_type" IN ('PLAYABLE_TOKENS', 'WITHDRAWABLE')),
  "direction" varchar(6) NOT NULL CHECK ("direction" IN ('DEBIT', 'CREDIT')),
  "amount" bigint NOT NULL CHECK ("amount" > 0),
  "currency" varchar(3) NOT NULL,
  "idempotency_key" varchar(128) NOT NULL UNIQUE,
  "created_at" timestamptz NOT NULL DEFAULT now()
);


DO $
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_ledger_direction_check') THEN
    ALTER TABLE "wallet_ledger_entries" ADD CONSTRAINT "wallet_ledger_direction_check" CHECK ("direction" IN ('DEBIT', 'CREDIT'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_ledger_amount_positive_check') THEN
    ALTER TABLE "wallet_ledger_entries" ADD CONSTRAINT "wallet_ledger_amount_positive_check" CHECK ("amount" > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_ledger_balance_type_check') THEN
    ALTER TABLE "wallet_ledger_entries" ADD CONSTRAINT "wallet_ledger_balance_type_check" CHECK ("balance_type" IN ('PLAYABLE_TOKENS', 'WITHDRAWABLE'));
  END IF;
END $;

CREATE INDEX IF NOT EXISTS "wallet_ledger_user_created_idx"
  ON "wallet_ledger_entries" ("user_id", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "wallet_ledger_transaction_idx"
  ON "wallet_ledger_entries" ("transaction_id");

CREATE OR REPLACE FUNCTION setta_reject_wallet_ledger_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Wallet ledger entries are immutable';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "wallet_ledger_immutable" ON "wallet_ledger_entries";
CREATE TRIGGER "wallet_ledger_immutable"
  BEFORE UPDATE OR DELETE ON "wallet_ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION setta_reject_wallet_ledger_mutation();

CREATE OR REPLACE FUNCTION setta_check_wallet_transaction_balance()
RETURNS trigger AS $$
DECLARE
  entry_count integer;
  debit_total numeric;
  credit_total numeric;
BEGIN
  SELECT COUNT(*),
    COALESCE(SUM(CASE WHEN "direction" = 'DEBIT' THEN "amount" ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN "direction" = 'CREDIT' THEN "amount" ELSE 0 END), 0)
  INTO entry_count, debit_total, credit_total
  FROM "wallet_ledger_entries"
  WHERE "transaction_id" = NEW."transaction_id"
    AND "currency" = NEW."currency";

  IF entry_count < 2 OR debit_total <> credit_total OR debit_total = 0 THEN
    RAISE EXCEPTION 'Wallet transaction % is not balanced for currency %', NEW."transaction_id", NEW."currency";
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "wallet_ledger_balanced" ON "wallet_ledger_entries";

DROP TRIGGER IF EXISTS "wallet_transactions_immutable" ON "wallet_transactions";
CREATE TRIGGER "wallet_transactions_immutable"
  BEFORE UPDATE OR DELETE ON "wallet_transactions"
  FOR EACH ROW EXECUTE FUNCTION setta_reject_wallet_ledger_mutation();
CREATE CONSTRAINT TRIGGER "wallet_ledger_balanced"
  AFTER INSERT ON "wallet_ledger_entries"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION setta_check_wallet_transaction_balance();
