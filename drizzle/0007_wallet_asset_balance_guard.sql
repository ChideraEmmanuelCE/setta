-- Enforce double-entry balancing independently for each wallet asset.
-- PLAYABLE_TOKENS and WITHDRAWABLE must never offset one another.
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
    AND "currency" = NEW."currency"
    AND "balance_type" = NEW."balance_type";

  IF entry_count < 2 OR debit_total <> credit_total OR debit_total = 0 THEN
    RAISE EXCEPTION
      'Wallet transaction % is not balanced for asset % and currency %',
      NEW."transaction_id", NEW."balance_type", NEW."currency";
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
