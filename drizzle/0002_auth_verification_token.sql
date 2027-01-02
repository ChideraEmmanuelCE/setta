-- Auth.js NeonAdapter requires the singular verification_token table name.
DO $$
BEGIN
  IF to_regclass('public.verification_token') IS NULL
     AND to_regclass('public.verification_tokens') IS NOT NULL THEN
    ALTER TABLE public.verification_tokens RENAME TO verification_token;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'verification_tokens_identifier_token_pk') THEN
    ALTER TABLE public.verification_token RENAME CONSTRAINT verification_tokens_identifier_token_pk TO verification_token_identifier_token_pk;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'verification_tokens_token_unique') THEN
    ALTER TABLE public.verification_token RENAME CONSTRAINT verification_tokens_token_unique TO verification_token_token_unique;
  END IF;
END $$;
