import "server-only";
import { Pool } from "pg";

const cache = globalThis as typeof globalThis & {
  smjvGsPool?: Pool;
};

export function gsPostgresPool(): Pool {
  const connectionString = process.env.GS_SYNC_DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "GS_SYNC_DATABASE_URL environment variable is missing. Please configure your PostgreSQL sync database URL."
    );
  }
  if (!cache.smjvGsPool) {
    cache.smjvGsPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return cache.smjvGsPool;
}
