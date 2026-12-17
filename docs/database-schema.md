# Setta database schema

Setta uses Neon PostgreSQL with Drizzle ORM.

## Apply schema changes

The repository includes a manual GitHub Actions workflow at **Actions → Apply Setta database schema → Run workflow**.

Before running it, add a repository or organization Actions secret named `DATABASE_URL` containing the Neon pooled connection string. The workflow runs `npm run db:push` against that database, then applies the idempotent SQL safeguards in migrations `0002` through `0006`.

For local development, set `DATABASE_URL` in your local environment and run:

```bash
npm ci
npm run db:push
```

Do not run schema pushes against production without reviewing the pending Drizzle changes and confirming a database backup is available.

## Game fairness migration

The schema adds `game_round_commitments` and a nullable `game_plays.commitment_id` reference. A round commitment publishes a SHA-256 hash before play, is single-use, expires after five minutes, and reveals the server seed after resolution. The verification endpoint reproduces the outcome using HMAC-SHA256.

Existing game history remains readable. Rounds created before the fairness migration do not have a commit-reveal proof and cannot be independently verified.

## Wallet accounting

The wallet schema separates playable token balances from withdrawable NGN minor-unit balances. New ledger postings use a transaction header plus immutable debit/credit entries. The database rejects ledger entry updates/deletes and checks that every posted transaction balances by currency at commit time. The server-side posting helper is in `lib/wallet/ledger.ts`.

Funding, match-support token debits, creator withdrawals and payment webhooks remain disabled until the payment provider, token conversion, reward destination and Nigerian regulatory requirements are approved. The legacy wallet fields are retained for compatibility during migration.

## Authentication

Email/password registration uses scrypt password hashes and creates the user, starter wallet and public profile in one database transaction. Google OAuth remains available when its credentials are configured. Phone/OTP login is not enabled because no SMS delivery provider and credentials have been selected.

Game server seeds are encrypted at rest with AES-256-GCM. Configure a dedicated `SETTA_SEED_ENCRYPTION_KEY` in Vercel and local environments; if it is absent, the implementation derives the encryption key from `AUTH_SECRET`. Keep the key stable: rotating it without re-encrypting stored commitments prevents later proof verification.
