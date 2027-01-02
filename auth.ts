import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import NeonAdapter from "@auth/neon-adapter";
import { Pool } from "@neondatabase/serverless";
import { db } from "@/lib/db";
import { profiles, wallets } from "@/lib/db/schema";

// Reuse one pool across hot reloads and serverless module reuse.
const globalForAuth = globalThis as typeof globalThis & { settaAuthPool?: Pool };
const pool = process.env.DATABASE_URL
  ? (globalForAuth.settaAuthPool ??= new Pool({ connectionString: process.env.DATABASE_URL }))
  : null;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: pool ? NeonAdapter(pool) : undefined,
  providers: [
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })]
      : []),
  ],
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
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
    redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      try {
        if (new URL(url).origin === baseUrl) return url;
      } catch {}
      return baseUrl;
    },
  },
});
