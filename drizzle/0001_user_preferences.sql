CREATE TABLE IF NOT EXISTS "user_preferences" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "battle_invites" boolean NOT NULL DEFAULT true,
  "creator_activity" boolean NOT NULL DEFAULT true,
  "product_updates" boolean NOT NULL DEFAULT false,
  "activity_visible" boolean NOT NULL DEFAULT true,
  "creator_discoverable" boolean NOT NULL DEFAULT true,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
