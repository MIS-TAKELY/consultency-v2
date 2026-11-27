import { eq } from "drizzle-orm";
import { createDrizzleClient, resolveDatabaseUrl } from "./client";
import { ACCOUNT_CLASS_GROUPS, DEFAULT_CHART_ACCOUNTS } from "./chart-of-accounts";
import * as schema from "./schema";

/**
 * Idempotent: adds any default chart-of-accounts entries a church is missing.
 * Existing codes are never touched, so locally renamed accounts keep their setup.
 */
async function main() {
  const { db, pool } = createDrizzleClient(resolveDatabaseUrl());
  const organizations = await db
    .select({ id: schema.organization.id, name: schema.organization.name })
    .from(schema.organization);

  let inserted = 0;

  for (const organization of organizations) {
    const existingLedgers = await db
      .select({ code: schema.ledger.code })
      .from(schema.ledger)
      .where(eq(schema.ledger.organizationId, organization.id));
    const existingCodes = new Set(existingLedgers.map((row) => row.code));
    const missing = DEFAULT_CHART_ACCOUNTS.filter(
      (account) => !existingCodes.has(account.code),
    );
    if (missing.length === 0) continue;

    const funds = await db
      .select({ id: schema.fund.id, code: schema.fund.code })
      .from(schema.fund)
      .where(eq(schema.fund.organizationId, organization.id));
    const fundIdByCode = new Map(funds.map((fund) => [fund.code, fund.id]));

    const groups = await db
      .select({ id: schema.group.id, name: schema.group.name })
      .from(schema.group)
      .where(eq(schema.group.organizationId, organization.id));
    const groupIdByName = new Map(groups.map((group) => [group.name, group.id]));

    for (const account of missing) {
      const meta = ACCOUNT_CLASS_GROUPS[account.accountClass];
      let groupId = groupIdByName.get(meta.name);
      if (!groupId) {
        groupId = crypto.randomUUID();
        await db.insert(schema.group).values({
          id: groupId,
          organizationId: organization.id,
          name: meta.name,
          nature: meta.nature,
          isSystem: true,
          description: `${meta.label} accounts`,
        });
        groupIdByName.set(meta.name, groupId);
      }

      const fundCode =
        account.code === "LED-GEN-INC"
          ? "fund-gen"
          : account.code === "LED-BLD-INC"
            ? "fund-bld"
            : account.code === "LED-MIS-INC"
              ? "fund-mis"
              : null;

      await db.insert(schema.ledger).values({
        id: crypto.randomUUID(),
        organizationId: organization.id,
        groupId,
        fundId: fundCode ? fundIdByCode.get(fundCode) ?? null : null,
        name: account.name,
        code: account.code,
        balanceType: account.balanceType,
        accountType: account.accountClass,
        openingBalance: "0.0000",
        isActive: true,
        description: account.description ?? null,
      });
      inserted += 1;
    }

    console.log(`${organization.name}: added ${missing.length} account(s)`);
  }

  console.log(`\nTotal accounts added: ${inserted}`);
  await pool.end();
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(`Backfill failed: ${error?.message || error}`);
    process.exit(1);
  });
