import { createDrizzleClient, resolveDatabaseUrl } from "./client";

export async function cleanDatabase() {
  const dbUrl = resolveDatabaseUrl();
  console.log(`\n🧹 Starting database clean & reset...`);
  console.log(`🔌 Target Database: ${dbUrl.replace(/:[^:@]+@/, ":***@")}`);

  const { pool } = createDrizzleClient(dbUrl);

  try {
    const checkRes = await pool.query("SELECT current_database(), current_user");
    console.log(`✅ Connected to database: "${checkRes.rows[0].current_database}" as "${checkRes.rows[0].current_user}"`);

    // Get all public table names
    const tablesRes = await pool.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`
    );

    const tables = tablesRes.rows.map((r: any) => `"${r.table_name}"`);

    if (tables.length > 0) {
      console.log(`🗑️  Truncating ${tables.length} tables with CASCADE...`);
      await pool.query(`TRUNCATE TABLE ${tables.join(", ")} CASCADE;`);
      console.log(`✨ All tables truncated successfully! Clean slate achieved.`);
    } else {
      console.log(`ℹ️  No tables found to truncate.`);
    }

    console.log(`🎉 Database is now completely fresh with 0 rows across all tables.\n`);
  } catch (err) {
    console.error("❌ Failed to clean database:", err);
    throw err;
  } finally {
    await pool.end();
  }
}

if (
  (typeof require !== "undefined" && require.main === module) ||
  (typeof process !== "undefined" && process.argv[1] && /clean(\.ts|\.js)?$/.test(process.argv[1]))
) {
  cleanDatabase()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

