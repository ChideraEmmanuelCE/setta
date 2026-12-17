CREATE TABLE IF NOT EXISTS "wallet_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" text REFERENCES "users"("id") ON DELETE RESTRICT,
  "account_type" varchar(24) NOT NULL,
  "currency" varchar(8) NOT NULL DEFAULT 'SETTA',
  "status" varchar(16) NOT NULL DEFAULT 'ACTIVE',
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_accounts_owner_type_currency_unique"
  ON "wallet_accounts" ("user_id", "account_type", "currency");

CREATE TABLE IF NOT EXISTS "wallet_transactions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "idempotency_key" varchar(96) NOT NULL UNIQUE,
  "reference_type" varchar(32) NOT NULL,
  "reference_id" varchar(96) NOT NULL,
  "status" varchar(16) NOT NULL DEFAULT 'POSTED',
  "description" varchar(180) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "wallet_ledger_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "transaction_id" uuid NOT NULL REFERENCES "wallet_transactions"("id") ON DELETE RESTRICT,
  "account_id" uuid NOT NULL REFERENCES "wallet_accounts"("id") ON DELETE RESTRICT,
  "direction" varchar(8) NOT NULL CHECK ("direction" IN ('DEBIT','CREDIT')),
  "amount_minor" bigint NOT NULL CHECK ("amount_minor" > 0),
  "currency" varchar(8) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "wallet_ledger_entries_transaction_idx"
  ON "wallet_ledger_entries" ("transaction_id");
CREATE INDEX IF NOT EXISTS "wallet_ledger_entries_account_created_idx"
  ON "wallet_ledger_entries" ("account_id", "created_at");

CREATE OR REPLACE FUNCTION prevent_wallet_ledger_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'wallet ledger entries are immutable';
END;
$$;
DROP TRIGGER IF EXISTS "wallet_ledger_entries_immutable" ON "wallet_ledger_entries";
CREATE TRIGGER "wallet_ledger_entries_immutable"
  BEFORE UPDATE OR DELETE ON "wallet_ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION prevent_wallet_ledger_mutation();

CREATE OR REPLACE FUNCTION enforce_wallet_transaction_balance()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  mismatch_count integer;
BEGIN
  SELECT count(*) INTO mismatch_count
  FROM (
    SELECT currency,
      COALESCE(sum(amount_minor) FILTER (WHERE direction = 'DEBIT'), 0) AS debits,
      COALESCE(sum(amount_minor) FILTER (WHERE direction = 'CREDIT'), 0) AS credits
    FROM wallet_ledger_entries
    WHERE transaction_id = NEW.transaction_id
    GROUP BY currency
  ) balances
  WHERE debits <> credits;
  IF mismatch_count > 0 THEN
    RAISE EXCEPTION 'wallet transaction % is not balanced by currency', NEW.transaction_id;
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS "wallet_transaction_balance_check" ON "wallet_ledger_entries";
CREATE CONSTRAINT TRIGGER "wallet_transaction_balance_check"
  AFTER INSERT ON "wallet_ledger_entries"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION enforce_wallet_transaction_balance();

ALTER TABLE "wallet_accounts"
  ADD CONSTRAINT "wallet_accounts_type_check"
  CHECK ("account_type" IN ('PLAYABLE_TOKENS','CREATOR_EARNINGS','PLATFORM_CLEARING','PAYMENT_CLEARING'));
ALTER TABLE "wallet_transactions"
  ADD CONSTRAINT "wallet_transactions_status_check"
  CHECK ("status" IN ('PENDING','POSTED','REVERSED','FAILED'));

CREATE OR REPLACE FUNCTION protect_wallet_transaction_header()
RETURNS trigger LANGUAGE plpgsql AS $
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'wallet transaction headers cannot be deleted';
  END IF;
  IF NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
    OR NEW.reference_type IS DISTINCT FROM OLD.reference_type
    OR NEW.reference_id IS DISTINCT FROM OLD.reference_id
    OR NEW.description IS DISTINCT FROM OLD.description
    OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'wallet transaction identity fields are immutable';
  END IF;
  IF NOT (
    (OLD.status = 'PENDING' AND NEW.status IN ('POSTED','FAILED'))
    OR (OLD.status = 'POSTED' AND NEW.status = 'REVERSED')
    OR OLD.status = NEW.status
  ) THEN
    RAISE EXCEPTION 'invalid wallet transaction status transition';
  END IF;
  RETURN NEW;
END;
$;
DROP TRIGGER IF EXISTS "wallet_transactions_immutable" ON "wallet_transactions";
CREATE TRIGGER "wallet_transactions_immutable"
  BEFORE UPDATE OR DELETE ON "wallet_transactions"
  FOR EACH ROW EXECUTE FUNCTION protect_wallet_transaction_header();
