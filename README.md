# Setta

A mobile-first social competition platform for creator battles and interactive mini-games.

## Stack

- Next.js 15 App Router + TypeScript
- Auth.js (Google OAuth) for account authentication
- Neon PostgreSQL + Drizzle ORM for persistent application data
- Tailwind CSS 4 and Lucide icons

## Local setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local`.
3. Create a Neon PostgreSQL project and add its pooled connection string as `DATABASE_URL`.
4. Generate an Auth.js secret (for example, `openssl rand -base64 32`) and add it as `AUTH_SECRET`.
5. Create a Google OAuth web application. Set its authorized redirect URI to `http://localhost:3000/api/auth/callback/google`, then add the client ID and secret as `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
6. Push the Drizzle schema to the Neon database: `npm run db:push`.
7. Start the app: `npm run dev`.

For production, configure the same environment variables in the hosting provider and use the production callback URL `https://YOUR_DOMAIN/api/auth/callback/google`.

## No-key local demo mode

Setta includes an isolated, temporary demo backend so the product can be reviewed before the owner provisions provider accounts.

1. Copy `.env.example` to `.env.local`.
2. Set `SETTA_DEMO_MODE=true`.
3. Leave `DATABASE_URL`, Google OAuth credentials, Sportmonks and LiveKit credentials blank.
4. Run `npm install` and `npm run dev`.
5. Create an account using the normal email/password form, then sign in.

In this mode, email/password registration, session sign-in, creator profile edits, public battle creation/discovery/invites, battle start/end, room presence, chat, reactions, synchronized mini-game rounds, commit/reveal proofs, game history, XP progression, leaderboard and the read-only zero-balance wallet are backed by an isolated in-memory store. A development banner identifies the mode in the UI.

**Demo mode limitations:** data exists only in the current Node.js process and is lost when the server restarts. It is not shared across separate server instances, browser deployments or multiple preview workers. Do not enable it in production, do not use real personal data, and do not treat demo activity as persistent user accounts or a live service. The development fallback secret is intentionally non-production and must never be used for real accounts.

## Provider ownership and production cutover

Provider credentials belong to the account owner or organisation that will operate Setta. The repository contains integration code and environment-variable names, not the provider's private keys. Before connecting a provider, decide who owns the account, who pays its bill, who can rotate/revoke keys, and who retains access if a developer relationship ends. Add secrets only to the authorised hosting project's environment settings.

- **Neon PostgreSQL:** persistent users, profiles, battles, wallet ledger, rounds and community data. Run `npm run db:push` against the intended database after reviewing migrations.
- **Auth.js:** email/password credentials are implemented; Google OAuth activates only after the owner supplies a Google OAuth client ID and secret and registers the exact callback URL.
- **Sportmonks:** the live football feed only displays fixtures returned by the configured provider. No sample scores are substituted when disconnected. Additional sports require separate provider coverage/integrations.
- **LiveKit/WebRTC:** battle rooms currently support persisted room state, chat, reactions, presence and turn-based synchronized game rounds. Live audio/video is not implemented as a working peer connection yet. It requires an owner-controlled LiveKit project, server credentials, participant-token endpoint, room permissions, client SDK and production network testing. A blank key must never be represented as a connected video room.
- **Payments and withdrawals:** remain disabled. XP is non-cash and non-transferable. No deposits, wagers, cash prizes or withdrawals are enabled.

## Backend foundation

- Auth.js route handlers and Google OAuth sign-in.
- Neon connection pool and Drizzle schema.
- Persistent user profiles with validated updates.
- Battle creation, public listing, invite lookup, authenticated joining, participant-capacity checks, and host notifications.
- Authenticated battle rooms with host-controlled start/end, persisted chat and reactions, participant-only access, and rate-limited room events.
- Creator follow/unfollow endpoints and a public creator leaderboard ranked by live follower counts.
- Authenticated wallet and ledger reads.
- Authenticated notification reads, unread counts, mark-as-read actions, and persistent notification/privacy preferences.
- Database tables for accounts, sessions, profiles, battles, participants, wallets, token ledger, follows, notifications, and admin settings.

## Live battle scoring

- Joined participants can play the battle's configured mini-game while the match is live.
- Even or Odd is synchronized: every joined participant submits one hidden pick for the same round; the server reveals a shared random result only after all participants submit. Lucky Spin and Spin the Bottle also use synchronized sessions: everyone joins the same round, then the server reveals one shared wheel result or one shared social prompt. Lucky Spin awards the same non-cash points to every participant in that round; Spin the Bottle awards no points.
- Incomplete rounds expire after 30 seconds; expired picks are cancelled and do not award points.
- Round sessions and per-player submissions are stored in `battle_round_sessions` and `battle_round_submissions`; resolved player scores are stored in `battle_rounds` and reflected in a server-calculated scoreboard.
- Round submissions use UUID idempotency keys and are limited to 20 per minute per participant.
- The workspace Battle history view lists the signed-in user's recent matches, participants, and saved scores.
- Participant presence uses authenticated 15-second heartbeats and a 45-second online window; room updates still use polling rather than WebSockets. The room client prevents overlapping refreshes, pauses polling while the tab is hidden or the device is offline, retries with capped backoff after failures, and refreshes immediately when connectivity or tab visibility returns. A connection indicator shows connected, reconnecting, and offline states.
- The battle host controls match start/end; players cannot submit scores directly.
- Run `npm run db:push` after pulling the latest schema to create `battle_round_sessions` (including its shared `result_text` outcome), `battle_round_submissions`, `battle_rounds`, and the participant `last_seen_at` column.
- This is server-recorded turn-based scoring. It does not provide video streaming, WebSocket transport, or real-money prizes.

## Mini-games

- Even or Odd uses a server-generated number and awards non-transferable experience points for a correct call.
- Lucky Spin selects a server-generated experience-point result.
- Spin the Bottle selects a friendly social prompt.
- Authenticated game results are saved to `game_plays`; requests are idempotent and limited to 10 rounds per minute per account.
- Experience points are not wallet tokens, have no cash value, and cannot be transferred or withdrawn.

## Live battle room

- Open a saved battle room at `/battle/[inviteCode]/room` after joining.
- Room state is persisted in PostgreSQL, the client refreshes room activity every three seconds, and the server automatically completes matches when their configured duration expires. The room shows a live countdown. This is polling, not WebSocket delivery.
- Chat and reactions are available to joined participants while a battle is live. The host alone can start or end a match.
- Run `npm run db:push` after pulling schema changes to create the `battle_events` and `battle_rounds` tables.
- Spectator access, live video, and WebSocket transport are not implemented yet. Battle scoring is server-generated and persisted.

## Public landing page

- The root route (`/`) is the public Setta marketing landing page.
- The signed-in product workspace is available at `/workspace`.
- Account sign-in returns users to `/workspace` after successful authentication.

## Mobile app distribution

- The workspace includes App Store and Google Play download badges. They remain visibly marked as coming soon until official listing URLs are configured.
- Set `NEXT_PUBLIC_APP_STORE_URL` and `NEXT_PUBLIC_GOOGLE_PLAY_URL` to the approved public listing URLs only after each app is published. Do not point these at generic store homepages or unpublished listing drafts.

## Important product boundaries

- The workspace loads persisted open battles and wallet balances for configured accounts. Authenticated battle creation, invitation lookup/joining, profile saves, preferences, creator discovery/follows, leaderboard counts, and saved mini-game results use server APIs. The overview hero battle artwork is an explicitly labelled preview, and some local-preview and admin controls remain demo-only.
- Wallet balances and recent ledger entries are read-only from the client. There is intentionally no client endpoint to mint tokens, change balances, deposit, withdraw, or settle prizes.
- No real-money wagering, prize payouts, deposits, or withdrawals are enabled.
- Battle scores and game outcomes must be settled by trusted server logic, not browser state.
- Before enabling payments or prize-based competition in Nigeria or any other market, confirm legal classification, licensing, age controls, KYC/AML requirements, and payment-provider approval.
- Admin settings require server-side role checks and audit logging before production use.


## Shareable match results

- Completed battles expose a read-only public result at `/match/[inviteCode]`; the route returns no result for open or live matches.
- The result API exposes only the match title, game format, public participant display names, final points, winner/tie state, round count, and completion date. Private profiles are represented as “Setta player”.
- The match page supports native device sharing with a clipboard fallback. It does not expose room chat, account identifiers, or authentication data.


- Completed entries in Battle history now open the public shareable result page; open and live entries continue to link to their battle room.


## Public creator profiles

- Public creator profiles are available at `/creator/[username]` and can be shared from the profile page.
- The public profile API returns only profiles explicitly marked public; private or missing profiles return not found.
- Follower totals come from the follows table. Match counts, wins, ties, and win rate are derived from completed battles and persisted round scores. A win rate is withheld until there is a decided match.
- The profile includes a small recent-match record and supports authenticated follow/unfollow actions by public username. It does not expose email addresses, account IDs, room chat, or private profile data.


## Creator identity links

- Public creator usernames are included in authenticated battle-room payloads only when the creator profile is public.
- Battle room participant lists, scoreboards, and round history link public creators to their shareable profile.
- Completed public match scoreboards link to the same creator profiles. Private profiles remain unlinked and are represented with the generic Setta player label.


## Creator progression

- Mini-game XP is calculated from persisted `game_plays.points`; it is separate from battle match scores, wallet tokens, and creator earnings.
- The authenticated `/api/progression` endpoint derives lifetime XP, saved rounds, best round, level, and achievements directly from account records. Public creator profiles include the same progression summary only when the profile is public.
- Levels use a transparent 100-XP interval: level 1 starts at 0 XP, and each additional 100 lifetime game XP advances one level. The progress bar shows progress within the current 100-XP interval.
- Achievements unlock from persisted activity: First round (1 saved round), Getting warmed up (10 saved rounds), Setta regular (25 saved rounds), and Century (100 lifetime game XP). Locked achievements are shown as locked; no reward or payout is implied.
- XP and achievements are game progression only. They have no cash value, cannot be transferred or withdrawn, and do not change wallet balances or battle scores.


## Personal analytics

- The authenticated `/api/analytics` endpoint summarizes the account's saved mini-game plays and battle participations.
- The workspace Analytics tab shows a 30-day summary, a 14-day daily activity chart, game preference breakdown, and a recent activity timeline.
- Analytics use persisted game-play and battle-participation records. They do not include preview-only battles, fabricated creator activity, or wallet/token estimates.
- Game XP, battle scores, and wallet tokens remain separate measures. Analytics are private to the signed-in account and responses are marked `private, no-store`.


## Creator earnings ledger foundation

- The `creator_earnings` table is an append-oriented accounting record for verified creator revenue allocations. Each source reference is unique to support idempotent settlement integrations.
- The authenticated `GET /api/creator/earnings` endpoint exposes only the signed-in creator's entries and aggregates, with private no-store caching.
- The workspace Earnings view is read-only and separates pending, available, held, and paid ledger amounts by currency. Amounts are stored in minor currency units.
- No client endpoint can create, edit, reverse, or mark ledger entries as paid. A trusted settlement service and audited administrative authorization are prerequisites for any future write path.
- Payouts and payout requests are explicitly disabled. No deposits, withdrawals, cash rewards, or automatic gameplay-to-cash conversions are implemented. Game XP and battle scores are not revenue.
- Before enabling any creator payments, implement verified revenue-source reconciliation, role-based approval, KYC/AML and age controls where required, immutable audit trails, provider reconciliation, and jurisdiction-specific legal and payment-provider review.
- Run `npm run db:push` after pulling the latest schema to create the `creator_earnings` table.


## Admin earnings review controls

- Configure `SETTA_ADMIN_EMAILS` as a comma-separated list of verified administrator email addresses in the server environment. Do not expose this allowlist with a `NEXT_PUBLIC_` variable.
- The `/api/admin/creator-earnings` endpoint requires an authenticated session whose email is on that server-side allowlist. Unlisted accounts receive HTTP 403.
- Administrators can review pending ledger entries and move them to `AVAILABLE` or `HELD` only. A review reason is required; the state change and audit record are written in one database transaction.
- The review endpoint cannot mark entries as paid and does not initiate transfers. Payouts and payout requests remain disabled.
- Admin review decisions are recorded in `admin_audit_logs`; actor identity, action, target record, reason, and timestamp are retained. The existing local demo controls are still not server-authoritative.
- Run `npm run db:push` after pulling schema changes to create `admin_audit_logs`.


## Admin earnings review controls

- Configure `SETTA_ADMIN_EMAILS` as a comma-separated list of verified administrator email addresses in the server environment. Do not expose this allowlist with a `NEXT_PUBLIC_` variable.
- The `/api/admin/creator-earnings` endpoint requires an authenticated session whose email is on that server-side allowlist. Unlisted accounts receive HTTP 403.
- Administrators can review pending ledger entries and move them to `AVAILABLE` or `HELD` only. A review reason is required; the state change and audit record are written in one database transaction.
- The review endpoint cannot mark entries as paid and does not initiate transfers. Payouts and payout requests remain disabled.
- Admin review decisions are recorded in `admin_audit_logs`; actor identity, action, target record, reason, and timestamp are retained. The existing local demo controls are still not server-authoritative.
- Run `npm run db:push` after pulling schema changes to create `admin_audit_logs`.


## Creator Studio

- Signed-in creators can open the private dashboard at `/studio` or from the workspace sidebar.
- `GET /api/creator/studio` returns the current user's profile, aggregate follower counts, new followers over the last 7 and 30 days, battle totals, game XP totals, top games, and recent saved game plays.
- The dashboard updates creator profile details through the authenticated `PUT /api/profile` endpoint. Username conflicts return HTTP 409 with a clear message.
- The audience panel includes a seven-day follower acquisition chart, based on the UTC date of each saved follow. It reports new follows, not net follower growth after unfollows.
- Public profile visibility is controlled by the saved creator profile. Private dashboard metrics are never exposed by the studio endpoint; follower identities are not returned.
- Performance figures are based on persisted follows, battle participation, and game-play records. XP remains non-cash game progression.
- Studio insights include a seven-day daily follower-acquisition trend, top games, recent game plays, and links to the creator's latest completed public match results.


## Creator Studio content drafts

- The authenticated `/api/creator/drafts` endpoint supports private draft creation, listing, editing, and deletion.
- Drafts are scoped to the signed-in creator and are never returned through public creator profile or match endpoints.
- Draft titles are limited to 80 characters and body content to 2,000 characters. Only records with `DRAFT` status can be edited or deleted through this API.
- The Creator Studio includes a responsive draft composer and saved-draft list. Drafts are private working material; public publishing, media uploads, and a public creator content feed are not enabled.
- Run `npm run db:push` after pulling the latest schema to create the `creator_drafts` table.


## Creator audience announcements

- Authenticated creators with a public profile can send a short in-app announcement to followers.
- Recipients must have creator activity notifications enabled. Users without a saved preferences row retain the default enabled behavior.
- Each announcement is limited to an 80-character title and 240-character message. Delivery is capped at 500 eligible followers per send, with a maximum of three sends per creator per hour.
- The announcement record and recipient notifications are written in one database transaction. The creator sees a private history with the recipient count.
- This is in-app notification delivery only; push and email delivery are not configured. Announcements do not create public feed posts.
- Run `npm run db:push` after pulling the latest schema to create the `creator_announcements` table.


## Creator discovery

- The workspace creator rail is backed by the public creator directory rather than seeded sample profiles.
- `GET /api/creators/discover` searches public creator display names, usernames, and bios, supports category filtering, and returns follower counts with a bounded page size.
- Follow state is resolved for the signed-in viewer and the response is private/no-store to prevent personalized data from entering shared caches.
- Follow and unfollow actions use the existing authenticated creator follow endpoint. Private profiles are excluded from discovery results and category filters.


- Public creator profiles include a related-creators section sourced from the same public directory, filtered to the profile's category and excluding the profile being viewed. Recommendations link to public profiles and use current follower totals; if the category has no other public creators, the page shows an honest empty state.


- The creator directory also has an authenticated Following view. It returns only public profiles that the signed-in viewer follows, while preserving search and category filters. Unauthenticated requests to the following-only API mode are rejected.


## Creator community feed

- The authenticated community page is available at `/community` and is linked from the workspace sidebar.
- The feed contains text updates from the signed-in creator and public creators they follow. A creator's profile must be public and their activity visibility preference must be enabled for their updates to appear.
- Creators can publish up to five text updates per hour (500 characters maximum), delete their own updates, and browse the feed in 40-item cursor-paginated pages with per-post reaction and comment totals.
- Followers can react to and comment on updates. Reactions are unique per account and post; comments are limited to 300 characters and 20 per account per 10 minutes.
- Feed, comment, and reaction APIs require authentication. Comment/reaction access is checked against the post owner's current public-profile, activity-visibility, and follow status. Private profiles and hidden activity are excluded from feed and comment identity results.
- This is a text-first feed. Photo/video uploads, public search, push delivery, and public web indexing are not enabled.
- Run `npm run db:push` after pulling the schema to create `creator_posts`, `creator_post_reactions`, and `creator_post_comments`.


### Community safety reports

- Signed-in users can report another creator's update for spam, harassment, hateful/abusive content, impersonation, or another concern. Reports can include up to 240 characters of context.
- A user can submit one report per post and is limited to five new reports per hour. Self-reporting is blocked.
- Reports are stored privately in `creator_post_reports` with an initial `OPEN` status; report details are never included in public feed responses.
- This adds report intake only. A secured moderator review queue, moderator roles, decisions, and enforcement actions are not yet enabled; reports must not be represented as already reviewed.
- Run `npm run db:push` after pulling the schema to create `creator_post_reports`.


### Moderator review workflow

- Configure `SETTA_ADMIN_EMAILS` as a comma-separated list of trusted moderator email addresses in the server environment. This is a server-only allowlist; the moderation API checks the authenticated session email on every request.
- The restricted moderation dashboard is available at `/moderation`. It lists up to 100 open reports and supports dismissing an individual report or hiding the reported post.
- Hiding a post marks all open reports for that post as resolved. Hidden posts are excluded from the community feed and can no longer receive comments, reactions, or new reports. The stored post remains available for audit purposes.
- Moderator decisions and the reporting account identifier are written to `admin_audit_logs` in the same database transaction as the moderation change.
- Moderator review is not automatic. A report remains open until an allowlisted moderator reviews it. Configure the allowlist before treating the review workflow as operational.
- Run `npm run db:push` after pulling the schema to add the post visibility flag and report table.


## Private creator messaging

- Signed-in users can open the private inbox at `/messages` or message a public creator from their public profile.
- Conversations and messages are persisted in `direct_conversations` and `direct_messages`. Thread reads and sends require the authenticated user to be one of the two participants.
- Messages are limited to 2,000 characters and 20 sends per minute per account. Inbox and thread responses are private and not cacheable.
- Users can block or unblock a conversation partner. A block prevents either participant from sending new messages and removes that conversation from inbox listings while the block is active; existing messages remain stored.
- New messages create an in-app notification. Push, email, media attachments, message deletion, and real-time WebSocket delivery are not enabled; the inbox refreshes periodically.
- Run `npm run db:push` after pulling the latest schema to create `direct_conversations`, `direct_messages`, and `user_blocks`.


### Private message safety and moderation

- Users can report another participant's message for spam, harassment, hate or abusive content, impersonation, threats, or another concern. Duplicate reports are prevented per message and reporter; each account may submit up to five message reports per hour.
- Moderators use `/moderation/messages`, protected by the server-side `SETTA_ADMIN_EMAILS` allowlist. They can dismiss a report or hide the reported message.
- Hidden messages remain in storage for audit purposes but are returned to participants as a moderation notice. Moderator decisions are written to `admin_audit_logs` transactionally with report status updates.
- Message status progresses from Sent to Delivered when the recipient's inbox loads, then Read when they open the conversation. Delivery and read timestamps are persisted in PostgreSQL.
- Conversation presence and typing indicators use authenticated activity heartbeats. Online status expires after 45 seconds without a heartbeat; typing expires after five seconds without a typing update. This is lightweight polling, not WebSocket real-time presence.
- Run `npm run db:push` after pulling the latest schema to create `direct_conversation_activity` for presence and typing state.
- Inbox and thread updates still use periodic polling; this is not WebSocket or push-based real-time delivery. A managed realtime transport remains a separate infrastructure step.
- Run `npm run db:push` after pulling the latest schema to add `delivered_at`, the message hidden flag, and `direct_message_reports` table.


## Account security and linked sign-in

The Account workspace section includes a read-only list of external identity providers linked to the authenticated user. The connections endpoint returns provider labels and connection types only; it never returns provider account identifiers or OAuth tokens.

Database-backed Auth.js sessions are listed with expiry timestamps. The session management endpoint can revoke other active sessions while preserving the current browser session. Session management requires the Auth.js database session strategy and a configured database; JWT preview sessions are not represented in the database session list. No IP address, device fingerprint, or geographic location is inferred or displayed.


## Account data export and privacy controls

- Authenticated users can download a private JSON export from Workspace → Account → Download your Setta data.
- The export includes account/profile details, saved preferences, wallet and creator-earnings ledger entries, follows, notifications, game activity, battle participation/results, creator drafts/announcements/posts, reactions/comments/reports, direct conversations/messages, and blocked-user relationships.
- The export intentionally excludes authentication provider access/refresh/ID tokens, session tokens, other users' credentials, and internal moderator audit logs. Conversation messages are included because they are part of the account's conversation history.
- Responses are marked private, no-store and downloaded as an attachment. The export is a copy of currently stored account data; it does not delete or modify the account.
- Privacy and notification preferences remain explicitly saved by the account holder in the Account workspace. Pull the latest schema before deploying if there are pending schema changes: npm run db:push.
