import { describe, expect, test } from "bun:test";
import { verifyPassword } from "better-auth/crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { organization } from "better-auth/plugins";
import {
  schema,
  resolveDatabaseUrl,
  createDrizzleClient,
  seedTenant,
  runMigrations,
} from "../src";
import { eq, and } from "drizzle-orm";

describe("Tenant Credential & Database Provisioning Suite", () => {
  test("resolveDatabaseUrl resolves valid connection string", () => {
    const url = resolveDatabaseUrl();
    expect(url).toBeDefined();
    expect(url.startsWith("postgresql://")).toBe(true);
  });

  test("all 23+ required production Drizzle tables and schemas are exported", () => {
    expect(schema.organization).toBeDefined();
    expect(schema.branch).toBeDefined();
    expect(schema.user).toBeDefined();
    expect(schema.session).toBeDefined();
    expect(schema.account).toBeDefined();
    expect(schema.verification).toBeDefined();
    expect(schema.churchMember).toBeDefined();
    expect(schema.group).toBeDefined();
    expect(schema.ledger).toBeDefined();
    expect(schema.voucher).toBeDefined();
    expect(schema.voucherEntry).toBeDefined();
    expect(schema.voucherSequence).toBeDefined();
    expect(schema.givingFund).toBeDefined();
    expect(schema.givingBatch).toBeDefined();
    expect(schema.givingContribution).toBeDefined();
    expect(schema.member).toBeDefined();
    expect(schema.family).toBeDefined();
    expect(schema.memberRelationship).toBeDefined();
    expect(schema.transferRequest).toBeDefined();
    expect(schema.pastoralCase).toBeDefined();
    expect(schema.serviceAttendance).toBeDefined();
    expect(schema.dutyRoster).toBeDefined();
    expect(schema.approvalInbox).toBeDefined();
  });

  test("runMigrations applies and verifies production migrations", async () => {
    const res = await runMigrations();
    expect(res).toBeDefined();
    expect(res.applied).toBeGreaterThanOrEqual(1);

    const { pool } = createDrizzleClient();
    try {
      const requiredTables = [
        "organization", "branch", "user", "session", "account", "verification",
        "church_member", "group", "ledger", "voucher", "voucher_entry",
        "voucher_sequence", "giving_fund", "giving_batch", "giving_contribution",
        "member", "family", "member_relationship", "transfer_request",
        "pastoral_case", "service_attendance", "duty_roster", "approval_inbox",
      ];
      const tableRes = await pool.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
      );
      const existing = new Set(tableRes.rows.map((r: any) => r.table_name));
      for (const t of requiredTables) {
        expect(existing.has(t)).toBe(true);
      }

      // Verify umbrella visibility and granular field selection columns
      for (const tbl of ["organization", "branch", "member"]) {
        const colRes = await pool.query(
          `SELECT column_name, data_type, is_nullable, column_default 
           FROM information_schema.columns 
           WHERE table_schema = 'public' AND table_name = $1 AND column_name LIKE 'umbrella%' 
           ORDER BY column_name`,
          [tbl]
        );
        expect(colRes.rows.length).toBe(2);
        const colMap = new Map(colRes.rows.map((r: any) => [r.column_name, r]));
        
        const visCol: any = colMap.get("umbrella_visibility");
        expect(visCol).toBeDefined();
        expect(visCol.data_type).toBe("boolean");
        expect(visCol.is_nullable).toBe("NO");
        expect(visCol.column_default).toContain("false");

        const fieldsCol: any = colMap.get("umbrella_visible_fields");
        expect(fieldsCol).toBeDefined();
        expect(fieldsCol.data_type).toBe("jsonb");
        expect(fieldsCol.is_nullable).toBe("NO");
        expect(fieldsCol.column_default).toContain("'{}'::jsonb");
      }
    } finally {
      await pool.end();
    }
  }, 30000);

  test("seedTenant provisions 'sachin' tenant, branch, funds, and credentials", async () => {
    const seedResult = await seedTenant();
    expect(seedResult.organization.slug).toBe("sachin");
    expect(seedResult.organization.name).toBe("Sachin Community Church");
    expect(seedResult.mainBranch.code).toBe("MAIN-01");

    const { db, pool } = createDrizzleClient();
    try {
      // 1. Verify Organization
      const org = await db.query.organization.findFirst({
        where: eq(schema.organization.slug, "sachin"),
      });
      expect(org).toBeDefined();
      expect(org?.isActive).toBe(true);
      expect(org?.subscriptionPlan).toBe("GROWTH");
      expect(org?.umbrellaVisibility).toBe(false);
      expect(org?.umbrellaVisibleFields).toEqual({});

      // 2. Verify Main Branch
      const branch = await db.query.branch.findFirst({
        where: and(
          eq(schema.branch.organizationId, org!.id),
          eq(schema.branch.code, "MAIN-01"),
        ),
      });
      expect(branch).toBeDefined();
      expect(branch?.isMainBranch).toBe(true);
      expect(branch?.city).toBe("Kathmandu");
      expect(branch?.umbrellaVisibility).toBe(false);
      expect(branch?.umbrellaVisibleFields).toEqual({});

      // 3. Verify Funds
      const funds = await db.query.fund.findMany({
        where: eq(schema.fund.organizationId, org!.id),
      });
      const fundCodes = funds.map((f) => f.code);
      expect(fundCodes).toContain("fund-gen");
      expect(fundCodes).toContain("fund-bld");
      expect(fundCodes).toContain("fund-mis");

      // 4. Verify Users, Password Hashes, and Memberships
      const expectedUsers = [
        { email: "pastor@sachin.org.np", role: "PASTOR" },
        { email: "treasurer@sachin.org.np", role: "TREASURER" },
        { email: "branchhead@sachin.org.np", role: "BRANCH_HEAD" },
      ];

      for (const exp of expectedUsers) {
        const u = await db.query.user.findFirst({
          where: eq(schema.user.email, exp.email),
        });
        expect(u).toBeDefined();
        expect(u?.role).toBe(exp.role);
        expect(u?.pinHash).toBeTruthy();

        // Account credential hash
        const acc = await db.query.account.findFirst({
          where: and(
            eq(schema.account.userId, u!.id),
            eq(schema.account.providerId, "credential"),
          ),
        });
        expect(acc).toBeDefined();
        expect(acc?.password).toBeTruthy();

        // Verify password against Better Auth crypto
        const isPasswordValid = await verifyPassword({
          hash: acc!.password!,
          password: "Sachin@2026!",
        });
        expect(isPasswordValid).toBe(true);

        const isWrongPasswordInvalid = await verifyPassword({
          hash: acc!.password!,
          password: "WrongPassword!",
        });
        expect(isWrongPasswordInvalid).toBe(false);

        // Membership
        const membership = await db.query.churchMember.findFirst({
          where: and(
            eq(schema.churchMember.userId, u!.id),
            eq(schema.churchMember.organizationId, org!.id),
          ),
        });
        expect(membership).toBeDefined();
        expect(membership?.role).toBe(exp.role);
      }

      // 5. Verify Central Head Church (grace / Grace Community Central)
      const headChurch = await db.query.organization.findFirst({
        where: eq(schema.organization.slug, "grace"),
      });
      expect(headChurch).toBeDefined();
      expect(headChurch?.isNetworkHead).toBe(true);
      expect(headChurch?.customDomain).toBe("head.localhost:3002");
      expect(headChurch?.name).toBe("Grace Community Central");
      expect(headChurch?.umbrellaVisibility).toBe(false);
      expect(headChurch?.umbrellaVisibleFields).toEqual({});

      // 6. Verify Independent Branch Tenants Linked to Head Church
      const branchSlugs = ["ktm", "lalitpur", "pokhara"];
      for (const bSlug of branchSlugs) {
        const bOrg = await db.query.organization.findFirst({
          where: eq(schema.organization.slug, bSlug),
        });
        expect(bOrg).toBeDefined();
        expect(bOrg?.parentOrganizationId).toBe(headChurch!.id);
        expect(bOrg?.isNetworkHead).toBe(false);
        expect(bOrg?.customDomain).toBe(`${bSlug}.localhost:3002`);
        expect(bOrg?.umbrellaVisibility).toBe(false);
        expect(bOrg?.umbrellaVisibleFields).toEqual({});

        // Verify Branch Main Branch default visibility
        const bBranch = await db.query.branch.findFirst({
          where: and(
            eq(schema.branch.organizationId, bOrg!.id),
            eq(schema.branch.isMainBranch, true),
          ),
        });
        expect(bBranch).toBeDefined();
        expect(bBranch?.umbrellaVisibility).toBe(false);
        expect(bBranch?.umbrellaVisibleFields).toEqual({});

        // Verify Branch Pastor & Treasurer are seeded with valid credentials
        const branchUsers = [
          `pastor@${bSlug}.org.np`,
          `treasurer@${bSlug}.org.np`,
        ];
        for (const bEmail of branchUsers) {
          const bUser = await db.query.user.findFirst({
            where: eq(schema.user.email, bEmail),
          });
          expect(bUser).toBeDefined();
          expect(bUser?.organizationId).toBe(bOrg!.id);

          const bAcc = await db.query.account.findFirst({
            where: and(
              eq(schema.account.userId, bUser!.id),
              eq(schema.account.providerId, "credential"),
            ),
          });
          expect(bAcc).toBeDefined();
          expect(bAcc?.password).toBeTruthy();

          const valid = await verifyPassword({
            hash: bAcc!.password!,
            password: "Sachin@2026!",
          });
          expect(valid).toBe(true);
        }
      }

      // 7. Verify Sample Member
      const member = await db.query.member.findFirst({
        where: and(
          eq(schema.member.organizationId, org!.id),
          eq(schema.member.memberCode, "MEM-001"),
        ),
      });
      expect(member).toBeDefined();
      expect(member?.fullName).toBe("Barnabas Gurung");
      expect(member?.umbrellaVisibility).toBe(false);
      expect(member?.umbrellaVisibleFields).toEqual({});
    } finally {
      await pool.end();
    }
  }, 30000);

  test("Better Auth signInEmail authenticates provisioned tenant credentials and rejects bad password", async () => {
    const { db, pool } = createDrizzleClient();
    try {
      const auth = betterAuth({
        secret: "test-better-auth-secret-32-chars-long!",
        baseURL: "http://localhost:4000",
        database: drizzleAdapter(db, {
          provider: "pg",
          schema,
        }),
        emailAndPassword: {
          enabled: true,
        },
        advanced: {
          database: {
            generateId: "uuid",
          },
        },
        plugins: [
          organization({
            schema: {
              member: {
                modelName: "churchMember",
              },
            },
          }),
        ],
      });

      // 1. Authenticate Pastor
      const pastorRes = await auth.api.signInEmail({
        body: {
          email: "pastor@sachin.org.np",
          password: "Sachin@2026!",
        },
      });
      expect(pastorRes.user.email).toBe("pastor@sachin.org.np");
      expect(pastorRes.token).toBeDefined();

      // 2. Authenticate Treasurer
      const treasurerRes = await auth.api.signInEmail({
        body: {
          email: "treasurer@sachin.org.np",
          password: "Sachin@2026!",
        },
      });
      expect(treasurerRes.user.email).toBe("treasurer@sachin.org.np");
      expect(treasurerRes.token).toBeDefined();

      // 3. Authenticate Branch Head
      const branchHeadRes = await auth.api.signInEmail({
        body: {
          email: "branchhead@sachin.org.np",
          password: "Sachin@2026!",
        },
      });
      expect(branchHeadRes.user.email).toBe("branchhead@sachin.org.np");
      expect(branchHeadRes.token).toBeDefined();

      // 4. Reject Invalid Password
      let failed = false;
      try {
        await auth.api.signInEmail({
          body: {
            email: "pastor@sachin.org.np",
            password: "WrongPassword!",
          },
        });
      } catch (err: any) {
        failed = true;
      }
      expect(failed).toBe(true);
    } finally {
      await pool.end();
    }
  }, 30000);

  test("umbrella privacy defaults enforce default-hidden behavior across organization, branch, and member", async () => {
    const { db, pool } = createDrizzleClient();
    try {
      const testOrgSlug = `test-org-${Date.now()}`;
      // Insert organization without specifying umbrellaVisibility or umbrellaVisibleFields
      const [insertedOrg] = await db
        .insert(schema.organization)
        .values({
          slug: testOrgSlug,
          name: "Default Hidden Test Church",
        })
        .returning();

      expect(insertedOrg.umbrellaVisibility).toBe(false);
      expect(insertedOrg.umbrellaVisibleFields).toEqual({});

      // Insert branch without specifying umbrellaVisibility or umbrellaVisibleFields
      const [insertedBranch] = await db
        .insert(schema.branch)
        .values({
          organizationId: insertedOrg.id,
          name: "Sub Branch Test",
          code: "SUB-01",
          city: "Pokhara",
        })
        .returning();

      expect(insertedBranch.umbrellaVisibility).toBe(false);
      expect(insertedBranch.umbrellaVisibleFields).toEqual({});

      // Insert member without specifying umbrellaVisibility or umbrellaVisibleFields
      const [insertedMember] = await db
        .insert(schema.member)
        .values({
          organizationId: insertedOrg.id,
          branchId: insertedBranch.id,
          memberCode: `M-${Date.now()}`,
          fullName: "Test Privacy Congregant",
          phone: `+977-98000000${Math.floor(Math.random() * 90 + 10)}`,
        })
        .returning();

      expect(insertedMember.umbrellaVisibility).toBe(false);
      expect(insertedMember.umbrellaVisibleFields).toEqual({});

      // Verify toggling visibility and configuring visible fields
      const [updatedBranch] = await db
        .update(schema.branch)
        .set({
          umbrellaVisibility: true,
          umbrellaVisibleFields: { city: true, phone: true },
        })
        .where(eq(schema.branch.id, insertedBranch.id))
        .returning();

      expect(updatedBranch.umbrellaVisibility).toBe(true);
      expect(updatedBranch.umbrellaVisibleFields).toEqual({ city: true, phone: true });

      const [updatedMember] = await db
        .update(schema.member)
        .set({
          umbrellaVisibility: true,
          umbrellaVisibleFields: { email: true, phone: false },
        })
        .where(eq(schema.member.id, insertedMember.id))
        .returning();

      expect(updatedMember.umbrellaVisibility).toBe(true);
      expect(updatedMember.umbrellaVisibleFields).toEqual({ email: true, phone: false });

      // Clean up test rows
      await db.delete(schema.member).where(eq(schema.member.id, insertedMember.id));
      await db.delete(schema.branch).where(eq(schema.branch.id, insertedBranch.id));
      await db.delete(schema.organization).where(eq(schema.organization.id, insertedOrg.id));
    } finally {
      await pool.end();
    }
  }, 30000);
});

