ALTER TABLE "battles"
  ADD COLUMN IF NOT EXISTS "category" varchar(32) NOT NULL DEFAULT 'Community';
