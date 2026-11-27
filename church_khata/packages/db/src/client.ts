import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as fs from "node:fs";
import * as path from "node:path";
import { schema, AppSchema } from "./schema";

export type DrizzleDb = NodePgDatabase<AppSchema>;

let defaultDb: DrizzleDb | null = null;
let defaultPool: Pool | null = null;

export function resolveDatabaseUrl(connectionString?: string): string {
  if (connectionString) return connectionString;
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const candidateDirs = [
    process.cwd(),
    path.resolve(process.cwd(), "apps/api"),
    path.resolve(process.cwd(), "packages/db"),
    path.resolve(__dirname, ".."),
    path.resolve(__dirname, "../../apps/api"),
  ];

  for (const dir of candidateDirs) {
    const envFile = path.resolve(dir, ".env");
    if (fs.existsSync(envFile)) {
      try {
        const content = fs.readFileSync(envFile, "utf-8");
        const match = content.match(/^DATABASE_URL=(.+)$/m);
        if (match) {
          const val = match[1].trim().replace(/^["']|["']$/g, "");
          if (val) {
            process.env.DATABASE_URL = val;
            return val;
          }
        }
      } catch {
        // ignore
      }
    }
  }

  return "postgresql://postgres:postgres@localhost:5432/church_khata";
}

export function createDrizzleClient(connectionString?: string): { db: DrizzleDb; pool: Pool } {
  const conn = resolveDatabaseUrl(connectionString);
  const pool = new Pool({ connectionString: conn });
  const db = drizzle(pool, { schema });
  return { db, pool };
}

export function getDb(connectionString?: string): DrizzleDb {
  if (!defaultDb) {
    const { db, pool } = createDrizzleClient(connectionString);
    defaultDb = db;
    defaultPool = pool;
  }
  return defaultDb;
}

