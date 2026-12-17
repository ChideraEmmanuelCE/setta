ALTER TABLE "game_round_commitments"
  ALTER COLUMN "nonce" TYPE bigint USING "nonce"::bigint;
