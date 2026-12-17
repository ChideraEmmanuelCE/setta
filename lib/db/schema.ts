import { randomUUID } from "node:crypto";
import {
  bigint, bigint, boolean, integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, varchar,
} from "drizzle-orm/pg-core";

// Auth.js adapter tables. Keep these names and columns aligned with @auth/neon-adapter.
export const users = pgTable("users", {
  id: text("id").primaryKey().$defaultFn(randomUUID),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date", withTimezone: true }),
  image: text("image"),
  passwordHash: text("password_hash"),
});
export const accounts = pgTable("accounts", {
  userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("providerAccountId").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
}, (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })]);
export const sessions = pgTable("sessions", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
});
export const verificationTokens = pgTable("verification_tokens", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull().unique(),
  expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
}, (t) => [primaryKey({ columns: [t.identifier, t.token] })]);

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  username: varchar("username", { length: 24 }).notNull().unique(),
  displayName: varchar("display_name", { length: 48 }).notNull(),
  bio: varchar("bio", { length: 160 }).notNull().default(""),
  category: varchar("category", { length: 32 }).notNull().default("Entertainment"),
  location: varchar("location", { length: 64 }),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const battles = pgTable("battles", {
  id: uuid("id").defaultRandom().primaryKey(),
  inviteCode: varchar("invite_code", { length: 16 }).notNull().unique(),
  hostId: text("host_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 72 }).notNull(),
  game: varchar("game", { length: 32 }).notNull(),
  format: varchar("format", { length: 24 }).notNull().default("1 vs 1"),
  durationMinutes: integer("duration_minutes").notNull().default(5),
  status: varchar("status", { length: 16 }).notNull().default("OPEN"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const battleParticipants = pgTable("battle_participants", {
  battleId: uuid("battle_id").notNull().references(() => battles.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  side: varchar("side", { length: 8 }).notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.battleId, t.userId] })]);

export const wallets = pgTable("wallets", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  balance: integer("balance").notNull().default(0),
  playableTokenBalance: bigint("playable_token_balance", { mode: "number" }).notNull().default(0),
  withdrawableBalanceMinor: bigint("withdrawable_balance_minor", { mode: "number" }).notNull().default(0),
  currency: varchar("currency", { length: 3 }).notNull().default("NGN"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const walletTransactions = pgTable("wallet_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  idempotencyKey: varchar("idempotency_key", { length: 96 }).notNull().unique(),
  referenceType: varchar("reference_type", { length: 32 }).notNull(),
  referenceId: varchar("reference_id", { length: 96 }),
  status: varchar("status", { length: 16 }).notNull().default("POSTED"),
  description: varchar("description", { length: 160 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const walletLedgerEntries = pgTable("wallet_ledger_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  transactionId: uuid("transaction_id").notNull().references(() => walletTransactions.id, { onDelete: "restrict" }),
  userId: text("user_id").references(() => users.id, { onDelete: "restrict" }),
  accountCode: varchar("account_code", { length: 32 }).notNull(),
  balanceType: varchar("balance_type", { length: 24 }).notNull(),
  direction: varchar("direction", { length: 6 }).notNull(),
  amount: bigint("amount", { mode: "number" }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const walletAccounts = pgTable("wallet_accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "restrict" }),
  accountType: varchar("account_type", { length: 24 }).notNull(),
  currency: varchar("currency", { length: 8 }).notNull().default("SETTA"),
  status: varchar("status", { length: 16 }).notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("wallet_accounts_owner_type_currency_unique").on(t.userId, t.accountType, t.currency)]);

export const walletTransactions = pgTable("wallet_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  idempotencyKey: varchar("idempotency_key", { length: 96 }).notNull().unique(),
  referenceType: varchar("reference_type", { length: 32 }).notNull(),
  referenceId: varchar("reference_id", { length: 96 }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("POSTED"),
  description: varchar("description", { length: 180 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const walletLedgerEntries = pgTable("wallet_ledger_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  transactionId: uuid("transaction_id").notNull().references(() => walletTransactions.id, { onDelete: "restrict" }),
  accountId: uuid("account_id").notNull().references(() => walletAccounts.id, { onDelete: "restrict" }),
  direction: varchar("direction", { length: 8 }).notNull(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: varchar("currency", { length: 8 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tokenLedger = pgTable("token_ledger", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  kind: varchar("kind", { length: 24 }).notNull(),
  reference: varchar("reference", { length: 96 }).notNull().unique(),
  description: varchar("description", { length: 160 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const creatorEarnings = pgTable("creator_earnings", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amountMinor: integer("amount_minor").notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("NGN"),
  source: varchar("source", { length: 32 }).notNull(),
  reference: varchar("reference", { length: 96 }).notNull().unique(),
  status: varchar("status", { length: 16 }).notNull().default("PENDING"),
  description: varchar("description", { length: 160 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const follows = pgTable("follows", {
  followerId: text("follower_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.followerId, t.creatorId] })]);
export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 32 }).notNull(),
  title: varchar("title", { length: 80 }).notNull(),
  body: varchar("body", { length: 240 }).notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const adminSettings = pgTable("admin_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adminAuditLogs = pgTable("admin_audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: text("actor_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  action: varchar("action", { length: 48 }).notNull(),
  entityType: varchar("entity_type", { length: 48 }).notNull(),
  entityId: varchar("entity_id", { length: 96 }).notNull(),
  details: text("details").notNull().default("{}"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userPreferences = pgTable("user_preferences", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  battleInvites: boolean("battle_invites").notNull().default(true),
  creatorActivity: boolean("creator_activity").notNull().default(true),
  productUpdates: boolean("product_updates").notNull().default(false),
  activityVisible: boolean("activity_visible").notNull().default(true),
  creatorDiscoverable: boolean("creator_discoverable").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});


export const battleEvents = pgTable("battle_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  battleId: uuid("battle_id").notNull().references(() => battles.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  eventType: varchar("event_type", { length: 16 }).notNull(),
  body: varchar("body", { length: 240 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});


export const gameRoundCommitments = pgTable("game_round_commitments", {
  id: uuid("id").defaultRandom().primaryKey(),
  requestId: varchar("request_id", { length: 36 }).notNull().unique(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  game: varchar("game", { length: 32 }).notNull(),
  serverSeedHash: varchar("server_seed_hash", { length: 64 }).notNull(),
  serverSeed: varchar("server_seed", { length: 64 }).notNull(),
  clientSeed: varchar("client_seed", { length: 64 }).notNull(),
  nonce: bigint("nonce", { mode: "number" }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const gamePlays = pgTable("game_plays", {
  id: uuid("id").defaultRandom().primaryKey(),
  requestId: varchar("request_id", { length: 36 }).notNull().unique(),
  commitmentId: uuid("commitment_id").references(() => gameRoundCommitments.id, { onDelete: "set null" }).unique(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  game: varchar("game", { length: 32 }).notNull(),
  selection: varchar("selection", { length: 24 }),
  outcome: varchar("outcome", { length: 240 }).notNull(),
  points: integer("points").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});


export const battleRoundSessions = pgTable("battle_round_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  battleId: uuid("battle_id").notNull().references(() => battles.id, { onDelete: "cascade" }),
  roundNumber: integer("round_number").notNull(),
  game: varchar("game", { length: 32 }).notNull(),
  resultNumber: integer("result_number"),
  resultText: varchar("result_text", { length: 240 }),
  status: varchar("status", { length: 16 }).notNull().default("OPEN"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

export const battleRoundSubmissions = pgTable("battle_round_submissions", {
  roundId: uuid("round_id").notNull().references(() => battleRoundSessions.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  requestId: varchar("request_id", { length: 36 }).notNull().unique(),
  selection: varchar("selection", { length: 24 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.roundId, t.userId] })]);

export const battleRounds = pgTable("battle_rounds", {
  id: uuid("id").defaultRandom().primaryKey(),
  roundId: uuid("round_id").references(() => battleRoundSessions.id, { onDelete: "set null" }),
  requestId: varchar("request_id", { length: 36 }).notNull().unique(),
  battleId: uuid("battle_id").notNull().references(() => battles.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  game: varchar("game", { length: 32 }).notNull(),
  selection: varchar("selection", { length: 24 }),
  outcome: varchar("outcome", { length: 240 }).notNull(),
  points: integer("points").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});


export const creatorDrafts = pgTable("creator_drafts", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 80 }).notNull(),
  body: varchar("body", { length: 2000 }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("DRAFT"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});


export const creatorAnnouncements = pgTable("creator_announcements", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 80 }).notNull(),
  body: varchar("body", { length: 240 }).notNull(),
  recipientCount: integer("recipient_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});


export const creatorPosts = pgTable("creator_posts", {
  id: uuid("id").defaultRandom().primaryKey(),
  authorId: text("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: varchar("body", { length: 500 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  isHidden: boolean("is_hidden").notNull().default(false),
});

export const creatorPostReactions = pgTable("creator_post_reactions", {
  postId: uuid("post_id").notNull().references(() => creatorPosts.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reaction: varchar("reaction", { length: 16 }).notNull().default("LIKE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.postId, t.userId] })]);

export const creatorPostComments = pgTable("creator_post_comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  postId: uuid("post_id").notNull().references(() => creatorPosts.id, { onDelete: "cascade" }),
  authorId: text("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: varchar("body", { length: 300 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});


export const creatorPostReports = pgTable("creator_post_reports", {
  postId: uuid("post_id").notNull().references(() => creatorPosts.id, { onDelete: "cascade" }),
  reporterId: text("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reason: varchar("reason", { length: 24 }).notNull(),
  details: varchar("details", { length: 240 }),
  status: varchar("status", { length: 16 }).notNull().default("OPEN"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.postId, t.reporterId] })]);

 
export const directConversations = pgTable("direct_conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  participantOneId: text("participant_one_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  participantTwoId: text("participant_two_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("direct_conversations_pair_idx").on(t.participantOneId, t.participantTwoId)]);

export const directMessages = pgTable("direct_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id").notNull().references(() => directConversations.id, { onDelete: "cascade" }),
  senderId: text("sender_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: varchar("body", { length: 2000 }).notNull(),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  readAt: timestamp("read_at", { withTimezone: true }),
  isHidden: boolean("is_hidden").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const directConversationActivity = pgTable("direct_conversation_activity", {
  conversationId: uuid("conversation_id").notNull().references(() => directConversations.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  typingUntil: timestamp("typing_until", { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.conversationId, t.userId] })]);

export const directMessageReports = pgTable("direct_message_reports", {
  messageId: uuid("message_id").notNull().references(() => directMessages.id, { onDelete: "cascade" }),
  reporterId: text("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reason: varchar("reason", { length: 24 }).notNull(),
  details: varchar("details", { length: 240 }),
  status: varchar("status", { length: 16 }).notNull().default("OPEN"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.messageId, t.reporterId] })]);

export const userBlocks = pgTable("user_blocks", {
  blockerId: text("blocker_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  blockedId: text("blocked_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })]);
