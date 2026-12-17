import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import NeonAdapter from "@auth/neon-adapter";
import { Pool } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { profiles, users, wallets } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/auth/password";
import { demoModeEnabled, findDemoUserByEmail } from "@/lib/demo-store";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
});

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const pool = process.env.DATABASE_URL
    ? new Pool({ connectionString: process.env.DATABASE_URL })
    : null;

  return {
    secret: process.env.AUTH_SECRET || (demoModeEnabled ? "setta-local-demo-secret-not-for-production-change-before-deploy" : undefined),
    adapter: pool ? NeonAdapter(pool) : undefined,
    providers: [
      Credentials({
        name: "Email and password",
        credentials: {
          email: { label: "Email", type: "email" },
          password: { label: "Password", type: "password" },
        },
        async authorize(credentials) {
          const parsed = credentialsSchema.safeParse(credentials);
          if (!parsed.success) return null;
          const email = parsed.data.email.toLowerCase();
          if (!db && demoModeEnabled) {
            const demoUser = findDemoUserByEmail(email);
            if (!demoUser || !(await verifyPassword(parsed.data.password, demoUser.passwordHash))) return null;
            return { id: demoUser.id, name: demoUser.name, email: demoUser.email, image: null };
          }
          if (!db) return null;
          const [user] = await db.select({
            id: users.id,
            name: users.name,
            email: users.email,
            image: users.image,
            passwordHash: users.passwordHash,
          }).from(users).where(eq(users.email, email)).limit(1);
          if (!user?.passwordHash) return null;
          const valid = await verifyPassword(parsed.data.password, user.passwordHash);
          if (!valid) return null;
          return { id: user.id, name: user.name, email: user.email, image: user.image };
        },
      }),
      ...(process.env.DATABASE_URL && process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
        ? [Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })]
        : []),
    ],
    // Credentials authentication requires JWT sessions; the Neon adapter still
    // persists users and OAuth accounts.
    session: { strategy: "jwt" },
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
