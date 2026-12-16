import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import NeonAdapter from "@auth/neon-adapter";
import { Pool } from "@neondatabase/serverless";
import { db } from "@/lib/db";
import { profiles, wallets } from "@/lib/db/schema";

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const pool = process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL })
    : null;

  return {
    adapter: pool ? NeonAdapter(pool) : undefined,
    providers: [
      ...(process.env.DATABASE_URL && process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
        ? [Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })]
        : []),
    ],
    session: { strategy: pool ? "database" : "jwt" },
    pages: { signIn: "/sign-in" },
    events: {
      async createUser({ user }) {
        if (!db || !user.id) return;
        await db.insert(wallets).values({ userId: user.id, balance: 0 }).onConflictDoNothing();
        const base = (user.email?.split("@")[0] ?? "player").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 14) || "player";
        const username = `${base}_${user.id.slice(-6).toLowerCase()}`;
        await db.insert(profiles).values({ userId: user.id, username, displayName: user.name || base }).onConflictDoNothing();
      },
    },
    callbacks: {
      session({ session, user, token }) {
        if (session.user) session.user.id = user?.id ?? token.sub ?? "";
        return session;
      },
    },
  };
});
