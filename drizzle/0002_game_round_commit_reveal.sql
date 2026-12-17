CREATE TABLE IF NOT EXISTS "game_round_commitments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "request_id" varchar(36) NOT NULL UNIQUE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "game" varchar(32) NOT NULL,
  "server_seed_hash" varchar(64) NOT NULL,
  "server_seed" varchar(160) NOT NULL,
  "client_seed" varchar(64) NOT NULL,
  "nonce" bigint NOT NULL,
  "expires_at" timestamptz NOT NULL DEFAULT (now() + interval '5 minutes'),
  "consumed_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE "game_plays"
  ADD COLUMN IF NOT EXISTS "commitment_id" uuid REFERENCES "game_round_commitments"("id") ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "game_plays_commitment_id_unique" ON "game_plays" ("commitment_id");
CREATE INDEX IF NOT EXISTS "game_round_commitments_user_created_idx" ON "game_round_commitments" ("user_id", "created_at");

ALTER TABLE "game_round_commitments" ALTER COLUMN "nonce" TYPE bigint;

ALTER TABLE "game_round_commitments" ALTER COLUMN "server_seed" TYPE varchar(160);
