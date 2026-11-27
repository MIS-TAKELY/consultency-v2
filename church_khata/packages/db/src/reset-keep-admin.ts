import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createDrizzleClient, resolveDatabaseUrl } from "./client";

/**
 * Wipes every church/business row while keeping the platform administrator's
 * login credentials (the `user` row and its `account` rows).
 *
 * Usage:
 *   bun run src/reset-keep-admin.ts            # dry run: show what would happen
 *   bun run src/reset-keep-admin.ts --execute  # take a backup, then reset
 */

function quoteIdentifier(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

async function listTables(pool: any): Promise<string[]> {
  const result = await pool.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`,
  );
  return result.rows.map((row: any) => String(row.table_name));
}

async function countRows(
  pool: any,
  tables: string[],
): Promise<Array<{ table: string; rows: number }>> {
  const counts: Array<{ table: string; rows: number }> = [];
  for (const table of tables) {
    const result = await pool.query(
      `SELECT count(*)::bigint AS count FROM ${quoteIdentifier(table)}`,
    );
    counts.push({ table, rows: Number(result.rows[0].count) });
  }
  return counts;
}

async function findAdmins(pool: any) {
  const result = await pool.query(
    `SELECT id, email, role, organization_id
     FROM "user"
     WHERE replace(lower(coalesce(role, '')), '_', '') LIKE '%superadmin%'
     ORDER BY email`,
  );
  return result.rows;
}

function backupDatabase(dbUrl: string): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .slice(0, 19);
  const target = path.join(os.tmpdir(), `church_khata_backup_${stamp}.dump`);

  const result = spawnSync(
    "pg_dump",
    ["--format=custom", "--no-owner", "--no-privileges", `--file=${target}`, dbUrl],
    { encoding: "utf8" },
  );

  if (result.error) {
    throw new Error(`pg_dump could not start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(
      `pg_dump failed (exit ${result.status}). Nothing was deleted. ${
        result.stderr || ""
      }`.trim(),
    );
  }
  if (!fs.existsSync(target) || fs.statSync(target).size === 0) {
    throw new Error("pg_dump produced an empty file. Nothing was deleted.");
  }
  return target;
}

async function resetKeepingAdmins(pool: any, adminIds: string[], tables: string[]) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `CREATE TEMP TABLE keep_user ON COMMIT DROP AS
         SELECT * FROM "user" WHERE id = ANY($1::uuid[])`,
      [adminIds],
    );
    // Organizations are removed, so the admin login must not point at one.
    await client.query(`UPDATE keep_user SET organization_id = NULL`);

    await client.query(
      `CREATE TEMP TABLE keep_account ON COMMIT DROP AS
         SELECT * FROM account WHERE user_id = ANY($1::uuid[])`,
      [adminIds],
    );

    const truncateList = tables.map(quoteIdentifier).join(", ");
    await client.query(`TRUNCATE TABLE ${truncateList} RESTART IDENTITY CASCADE`);

    const userInsert = await client.query(
      `INSERT INTO "user" SELECT * FROM keep_user`,
    );
    const accountInsert = await client.query(
      `INSERT INTO account SELECT * FROM keep_account`,
    );

    await client.query("COMMIT");

    return {
      users: userInsert.rowCount ?? 0,
      accounts: accountInsert.rowCount ?? 0,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  const execute = process.argv.includes("--execute");
  const dbUrl = resolveDatabaseUrl();
  const { pool } = createDrizzleClient(dbUrl);

  try {
    const identity = await pool.query(
      "SELECT current_database() AS database, current_user AS username",
    );
    console.log(
      `\nDatabase: ${identity.rows[0].database} as ${identity.rows[0].username} (${dbUrl.replace(/:[^:@]+@/, ":***@")})`,
    );

    const tables = await listTables(pool);
    const counts = await countRows(pool, tables);
    const admins = await findAdmins(pool);

    console.log(`\nTables: ${tables.length}`);
    console.log(
      counts
        .map((entry) => `  ${entry.table.padEnd(30)} ${entry.rows}`)
        .join("\n"),
    );

    console.log(`\nAdmin logins to keep: ${admins.length}`);
    for (const admin of admins) {
      console.log(`  ${admin.email} (role: ${admin.role})`);
    }

    if (admins.length === 0) {
      console.log(
        "\nNo SUPER_ADMIN account found. Refusing to delete anything — you would lock yourself out.",
      );
      return;
    }

    if (!execute) {
      console.log(
        "\nDry run only. Re-run with --execute to back up the database and wipe it.",
      );
      return;
    }

    const backupPath = backupDatabase(dbUrl);
    console.log(`\nBackup written: ${backupPath}`);

    const adminIds = admins.map((admin: any) => String(admin.id));
    const restored = await resetKeepingAdmins(pool, adminIds, tables);
    console.log(
      `\nRemoved church data from ${tables.length} tables. Restored ${restored.users} admin login(s) and ${restored.accounts} credential record(s).`,
    );

    const after = await countRows(pool, tables);
    const nonEmpty = after.filter((entry) => entry.rows > 0);
    console.log(
      `\nRows remaining:\n${nonEmpty
        .map((entry) => `  ${entry.table.padEnd(30)} ${entry.rows}`)
        .join("\n")}`,
    );
  } finally {
    await pool.end();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(`\nReset failed: ${error?.message || error}`);
    process.exit(1);
  });
