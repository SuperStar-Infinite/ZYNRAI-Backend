import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Create connection to Supabase PostgreSQL
export const connection = postgres(process.env.DATABASE_URL, {
  prepare: false, // Disable prepared statements for compatibility
});

export const db = drizzle(connection, { schema });
