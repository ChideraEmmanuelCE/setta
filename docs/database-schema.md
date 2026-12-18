# Setta database schema

Setta uses Neon PostgreSQL with Drizzle ORM.

## Applying schema changes

The repository includes a manually dispatched GitHub Actions workflow at **Actions → Apply Setta database schema → Run workflow**.

**Do not run this workflow against production until the pending schema diff and every SQL migration have been reviewed and a current, restorable database backup has been verified.** The workflow requires two explicit acknowledgements (backup exists and schema/migrations reviewed), a backup reference, and the `DATABASE_URL` Actions secret. These inputs record operator confirmation; they do not independently verify that a backup exists or that a migration is safe.

The workflow runs `npm run db:push` first, then applies the SQL safeguards in this order:

1. `drizzle/0002_game_round_commit_reveal.sql`
2. `drizzle/0003_email_password_auth.sql`
3. `drizzle/0004_double_entry_wallet.sql`
4. `drizzle/0005_battle_visibility.sql`
5. `drizzle/0006_battle_category.sql`
6. `drizzle/0007_wallet_asset_balance_guard.sql`
7. `drizzle/0008_battle_round_persistence.sql`

The wallet asset guard is migration **0007** (not 0005). Migration **0008** creates the durable battle event, round session, submission, and result tables. Never rename or reorder these files without reviewing their dependencies and the live database state.

For local development, install dependencies with `npm install`, set `DATABASE_URL` in your local environment, review the generated schema changes, and only then run:

```bash
npm run db:push
```

Do not run schema pushes against production without reviewing the pending Drizzle changes and confirming a restorable backup is available. This repository currently does not include a package lockfile, so `npm ci` is not available until a lockfile is generated and committed.

## Game fairness migration

The schema adds `game_round_commitments` and a nullable `game_plays.commitment_id` reference. A round commitment publishes a SHA-256 hash before play, is single-use, expires after five minutes, and reveals the server seed after resolution. The verification endpoint reproduces the outcome using HMAC-SHA256.

Existing game history remains readable. Rounds created before the fairness migration do not have a commit-reveal proof and cannot be independently verified.

## Wallet accounting

The wallet schema separates playable token balances from withdrawable NGN minor-unit balances. New ledger postings use a transaction header plus immutable debit/credit entries. The database rejects ledger entry updates/deletes and checks that every posted transaction balances by currency at commit time. The server-side posting helper is in `lib/wallet/ledger.ts`.

Funding, match-support token debits, creator withdrawals and payment webhooks remain disabled until the payment provider, token conversion, reward destination and Nigerian regulatory requirements are approved. The legacy wallet fields are retained for compatibility during migration.

## Authentication

Email/password registration uses scrypt password hashes and creates the user, starter wallet and public profile in one database transaction. Google OAuth remains available when its credentials are configured. Phone/OTP login is not enabled because no SMS delivery provider and credentials have been selected.

Game server seeds are encrypted at rest with AES-256-GCM. Configure a dedicated `SETTA_SEED_ENCRYPTION_KEY` in the deployment and local environments; if it is absent, the implementation derives the encryption key from `AUTH_SECRET`. Keep the key stable: rotating it without re-encrypting stored commitments prevents later proof verification.
