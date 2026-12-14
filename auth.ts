import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { NeonAdapter } from "@auth/neon-adapter";
import { Pool } from "@neondatabase/serverless";

const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL }) : null;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: pool ? NeonAdapter(pool) : undefined,
  providers: [
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })]
      : []),
  ],
  session: { strategy: pool ? "database" : "jwt" },
  pages: { signIn: "/sign-in" },
  callbacks: {
    session({ session, user, token }) {
      if (session.user) session.user.id = user?.id ?? token.sub ?? "";
      return session;
    },
  },
});
