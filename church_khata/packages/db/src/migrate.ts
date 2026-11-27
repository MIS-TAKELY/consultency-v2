import { migrate } from "drizzle-orm/node-postgres/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { createDrizzleClient, resolveDatabaseUrl } from "./client";
import * as path from "node:path";
import * as fs from "node:fs";

export async function runMigrations(connectionString?: string): Promise<{ applied: number }> {
  const conn = resolveDatabaseUrl(connectionString);
  const { db, pool } = createDrizzleClient(conn);

  try {
    const candidateFolders = [
      path.resolve(__dirname, "../migrations"),
      path.resolve(__dirname, "../../migrations"),
      path.resolve(process.cwd(), "packages/db/migrations"),
      path.resolve(process.cwd(), "migrations"),
    ];

    const migrationsFolder = candidateFolders.find((f) => fs.existsSync(f));
    if (!migrationsFolder) {
      throw new Error(`Could not locate migrations folder. Checked: ${candidateFolders.join(", ")}`);
    }

    // Ensure drizzle schema and journal table exist
    await pool.query('CREATE SCHEMA IF NOT EXISTS "drizzle"');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (
        id SERIAL PRIMARY KEY,
        hash text NOT NULL,
        created_at bigint
      )
    `);

    // Check if database was already partially pushed or created
    const existingTableCheck = await pool.query(`
      SELECT 1 FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_name = 'organization'
    `);
    const existingMigCheck = await pool.query(`SELECT COUNT(*) as count FROM "drizzle"."__drizzle_migrations"`);
    const migCount = parseInt(existingMigCheck.rows[0]?.count || "0", 10);

    // If tables exist but migration table is empty, baseline the initial migration
    if (existingTableCheck.rows.length > 0 && migCount === 0) {
      const files = readMigrationFiles({ migrationsFolder });
      if (files.length > 0) {
        const initial = files[0];
        await pool.query(
          `INSERT INTO "drizzle"."__drizzle_migrations" (hash, created_at) VALUES ($1, $2)`,
          [initial.hash, Date.now()]
        );
        console.log(`📌 Baselined initial migration: ${initial.hash.slice(0, 8)}...`);
      }
    }

    // Apply any pending migrations
    await migrate(db, { migrationsFolder });
    console.log("✅ Drizzle migrations applied successfully.");

    return { applied: 1 };
  } finally {
    await pool.end();
  }
}

if (
  (typeof require !== "undefined" && require.main === module) ||
  (typeof process !== "undefined" && process.argv[1] && /migrate(\.ts|\.js)?$/.test(process.argv[1]))
) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Migration failed:", err);
      process.exit(1);
    });
}
