-- Durable battle activity and round state.
-- These tables are required by the database-backed battle room API.
CREATE TABLE IF NOT EXISTS "battle_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "battle_id" uuid NOT NULL REFERENCES "battles"("id") ON DELETE CASCADE,
  "user_id" text REFERENCES "users"("id") ON DELETE SET NULL,
  "event_type" varchar(16) NOT NULL,
  "body" varchar(240) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "battle_round_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "battle_id" uuid NOT NULL REFERENCES "battles"("id") ON DELETE CASCADE,
  "round_number" integer NOT NULL,
  "game" varchar(32) NOT NULL,
  "result_number" integer,
  "result_text" varchar(240),
  "status" varchar(16) NOT NULL DEFAULT 'OPEN',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "resolved_at" timestamptz
);

CREATE TABLE IF NOT EXISTS "battle_round_submissions" (
  "round_id" uuid NOT NULL REFERENCES "battle_round_sessions"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "request_id" varchar(36) NOT NULL UNIQUE,
  "selection" varchar(24) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "battle_round_submissions_round_user_pk" PRIMARY KEY ("round_id", "user_id")
);

CREATE TABLE IF NOT EXISTS "battle_rounds" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "round_id" uuid REFERENCES "battle_round_sessions"("id") ON DELETE SET NULL,
  "request_id" varchar(36) NOT NULL UNIQUE,
  "battle_id" uuid NOT NULL REFERENCES "battles"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "game" varchar(32) NOT NULL,
  "selection" varchar(24),
  "outcome" varchar(240) NOT NULL,
  "points" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

-- Enforce one numbered session per battle and one scored result per player per round.
CREATE UNIQUE INDEX IF NOT EXISTS "battle_round_sessions_battle_number_idx"
  ON "battle_round_sessions" ("battle_id", "round_number");
CREATE UNIQUE INDEX IF NOT EXISTS "battle_rounds_round_user_idx"
  ON "battle_rounds" ("round_id", "user_id");
CREATE INDEX IF NOT EXISTS "battle_events_battle_created_idx"
  ON "battle_events" ("battle_id", "created_at");
CREATE INDEX IF NOT EXISTS "battle_round_sessions_battle_status_idx"
  ON "battle_round_sessions" ("battle_id", "status", "round_number");
CREATE INDEX IF NOT EXISTS "battle_round_submissions_round_idx"
  ON "battle_round_submissions" ("round_id");
CREATE INDEX IF NOT EXISTS "battle_rounds_battle_created_idx"
  ON "battle_rounds" ("battle_id", "created_at");
CREATE INDEX IF NOT EXISTS "battle_rounds_user_created_idx"
  ON "battle_rounds" ("user_id", "created_at");
