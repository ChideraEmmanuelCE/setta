CREATE TABLE IF NOT EXISTS "users" (
  "id" text PRIMARY KEY NOT NULL,
  "name" text,
  "email" text,
  "emailVerified" timestamptz,
  "image" text,
  CONSTRAINT "users_email_unique" UNIQUE("email")
);
CREATE TABLE IF NOT EXISTS "accounts" (
  "userId" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" text NOT NULL,
  "provider" text NOT NULL,
  "providerAccountId" text NOT NULL,
  "refresh_token" text,
  "access_token" text,
  "expires_at" integer,
  "token_type" text,
  "scope" text,
  "id_token" text,
  "session_state" text,
  CONSTRAINT "accounts_provider_providerAccountId_pk" PRIMARY KEY("provider","providerAccountId")
);
CREATE TABLE IF NOT EXISTS "sessions" (
  "sessionToken" text PRIMARY KEY NOT NULL,
  "userId" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "expires" timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS "verification_tokens" (
  "identifier" text NOT NULL,
  "token" text NOT NULL,
  "expires" timestamptz NOT NULL,
  CONSTRAINT "verification_tokens_identifier_token_pk" PRIMARY KEY("identifier","token"),
  CONSTRAINT "verification_tokens_token_unique" UNIQUE("token")
);
CREATE TABLE IF NOT EXISTS "profiles" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "username" varchar(24) NOT NULL UNIQUE,
  "display_name" varchar(48) NOT NULL,
  "bio" varchar(160) NOT NULL DEFAULT '',
  "category" varchar(32) NOT NULL DEFAULT 'Entertainment',
  "location" varchar(64),
  "is_public" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "battles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "invite_code" varchar(16) NOT NULL UNIQUE,
  "host_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" varchar(72) NOT NULL,
  "game" varchar(32) NOT NULL,
  "format" varchar(24) NOT NULL DEFAULT '1 vs 1',
  "duration_minutes" integer NOT NULL DEFAULT 5,
  "status" varchar(16) NOT NULL DEFAULT 'OPEN',
  "starts_at" timestamptz,
  "ends_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "battle_participants" (
  "battle_id" uuid NOT NULL REFERENCES "battles"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "side" varchar(8) NOT NULL,
  "joined_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "battle_participants_battle_id_user_id_pk" PRIMARY KEY("battle_id","user_id")
);
CREATE TABLE IF NOT EXISTS "wallets" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "balance" integer NOT NULL DEFAULT 0,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "token_ledger" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "amount" integer NOT NULL,
  "kind" varchar(24) NOT NULL,
  "reference" varchar(96) NOT NULL UNIQUE,
  "description" varchar(160) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "follows" (
  "follower_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "creator_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "follows_follower_id_creator_id_pk" PRIMARY KEY("follower_id","creator_id")
);
CREATE TABLE IF NOT EXISTS "notifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" varchar(32) NOT NULL,
  "title" varchar(80) NOT NULL,
  "body" varchar(240) NOT NULL,
  "read_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "admin_settings" (
  "key" varchar(64) PRIMARY KEY NOT NULL,
  "value" text NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "battles_status_created_idx" ON "battles" ("status","created_at");
CREATE INDEX IF NOT EXISTS "battle_participants_user_idx" ON "battle_participants" ("user_id");
CREATE INDEX IF NOT EXISTS "token_ledger_user_created_idx" ON "token_ledger" ("user_id","created_at");
CREATE INDEX IF NOT EXISTS "notifications_user_created_idx" ON "notifications" ("user_id","created_at");
