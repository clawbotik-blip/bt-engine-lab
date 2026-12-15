import "server-only";
import { PrismaClient } from "@prisma/client";

// One client per process; the global survives hot reloads in development.
const globalForDb = globalThis as unknown as { __btelPrisma?: PrismaClient };

/** The database client, or null when DATABASE_URL is not set. */
export function getDb(): PrismaClient | null {
  if (!process.env.DATABASE_URL?.trim()) return null;
  globalForDb.__btelPrisma ??= new PrismaClient();
  return globalForDb.__btelPrisma;
}
