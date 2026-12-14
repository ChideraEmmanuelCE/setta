import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString && process.env.NODE_ENV === "production") {
  throw new Error("DATABASE_URL is required in production.");
}

const globalForDb = globalThis as unknown as { neonPool?: Pool };
const pool = globalForDb.neonPool ?? (connectionString ? new Pool({ connectionString }) : null);
if (process.env.NODE_ENV !== "production" && pool) globalForDb.neonPool = pool;

export const db = pool ? drizzle(pool, { schema }) : null;
export type Database = NonNullable<typeof db>;
