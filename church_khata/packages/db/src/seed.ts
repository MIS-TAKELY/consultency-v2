import { hashPassword } from "better-auth/crypto";
import { eq, and, ne } from "drizzle-orm";
import { createDrizzleClient, resolveDatabaseUrl } from "./client";
import { schema } from "./schema";

async function provisionFundsAndLedgersForOrg(
  db: any,
  orgId: string,
  branchId: string,
) {
  const fundsToProvision = [
    {
      code: "fund-gen",
      name: "General Operating Fund",
      type: "UNRESTRICTED" as const,
      color: "#4F46E5",
      budgetAmount: "500000.0000",
      currentBalance: "150000.0000",
    },
    {
      code: "fund-bld",
      name: "Building Project Fund",
      type: "RESTRICTED" as const,
      color: "#059669",
      budgetAmount: "2000000.0000",
      currentBalance: "450000.0000",
    },
    {
      code: "fund-mis",
      name: "Missions & Outreach",
      type: "RESTRICTED" as const,
      color: "#D97706",
      budgetAmount: "300000.0000",
      currentBalance: "75000.0000",
    },
  ];

  const fundMap: Record<string, string> = {};

  for (const f of fundsToProvision) {
    let existingFund = await db.query.fund.findFirst({
      where: and(
        eq(schema.fund.organizationId, orgId),
        eq(schema.fund.code, f.code),
      ),
    });

    if (!existingFund) {
      const [insertedFund] = await db
        .insert(schema.fund)
        .values({
          id: crypto.randomUUID(),
          organizationId: orgId,
          branchId,
          code: f.code,
          name: f.name,
          type: f.type,
          color: f.color,
          budgetAmount: f.budgetAmount,
          currentBalance: f.currentBalance,
          isActive: true,
        })
        .returning();
      fundMap[f.code] = insertedFund.id;
    } else {
      fundMap[f.code] = existingFund.id;
    }
  }

  let incomeGroup = await db.query.group.findFirst({
    where: and(
      eq(schema.group.organizationId, orgId),
      eq(schema.group.name, "Direct Church Income"),
    ),
  });

  if (!incomeGroup) {
    const [insertedGroup] = await db
      .insert(schema.group)
      .values({
        id: crypto.randomUUID(),
        organizationId: orgId,
        name: "Direct Church Income",
        nature: "CREDIT",
        isSystem: true,
        description: "Sunday collections, tithes, and special fund offerings",
      })
      .returning();
    incomeGroup = insertedGroup;
  }

  const ledgersToProvision = [
    {
      name: "General Tithes & Offerings",
      code: "LED-GEN-INC",
      fundCode: "fund-gen",
      balanceType: "CREDIT" as const,
    },
    {
      name: "Building Fund Offerings",
      code: "LED-BLD-INC",
      fundCode: "fund-bld",
      balanceType: "CREDIT" as const,
    },
    {
      name: "Missions & Outreach Offerings",
      code: "LED-MIS-INC",
      fundCode: "fund-mis",
      balanceType: "CREDIT" as const,
    },
  ];

  const ledgerMap: Record<string, string> = {};

  for (const l of ledgersToProvision) {
    let existingLedger = await db.query.ledger.findFirst({
      where: and(
        eq(schema.ledger.organizationId, orgId),
        eq(schema.ledger.code, l.code),
      ),
    });

    if (!existingLedger) {
      const [insertedLedger] = await db
        .insert(schema.ledger)
        .values({
          id: crypto.randomUUID(),
          organizationId: orgId,
          groupId: incomeGroup.id,
          fundId: fundMap[l.fundCode],
          name: l.name,
          code: l.code,
          balanceType: l.balanceType,
          openingBalance: "0.0000",
          isActive: true,
        })
        .returning();
      ledgerMap[l.code] = insertedLedger.id;
    } else {
      ledgerMap[l.code] = existingLedger.id;
    }
  }

  const givingFunds = [
    {
      code: "fund-gen",
      name: "General Operating Offering",
      kind: "OFFERING" as const,
      ledgerCode: "LED-GEN-INC",
      fundCode: "fund-gen",
    },
    {
      code: "fund-bld",
      name: "Building Project Fund",
      kind: "SPECIAL" as const,
      ledgerCode: "LED-BLD-INC",
      fundCode: "fund-bld",
    },
    {
      code: "fund-mis",
      name: "Missions & Outreach",
      kind: "DONATION" as const,
      ledgerCode: "LED-MIS-INC",
      fundCode: "fund-mis",
    },
    {
      code: "fund-tithe",
      name: "Tithes & Regular Giving",
      kind: "TITHE" as const,
      ledgerCode: "LED-GEN-INC",
      fundCode: "fund-gen",
    },
  ];

  for (const gf of givingFunds) {
    let existingGf = await db.query.givingFund.findFirst({
      where: and(
        eq(schema.givingFund.organizationId, orgId),
        eq(schema.givingFund.code, gf.code),
      ),
    });

    if (!existingGf) {
      await db.insert(schema.givingFund).values({
        id: crypto.randomUUID(),
        organizationId: orgId,
        code: gf.code,
        name: gf.name,
        kind: gf.kind,
        ledgerId: ledgerMap[gf.ledgerCode],
        fundId: fundMap[gf.fundCode],
        active: true,
      });
    }
  }

  const existingSeq = await db.query.voucherSequence.findFirst({
    where: eq(schema.voucherSequence.organizationId, orgId),
  });
  if (!existingSeq) {
    await db.insert(schema.voucherSequence).values({
      organizationId: orgId,
      lastNumber: 0,
    });
  }

  const existingBatchSeq = await db.query.givingBatchSequence.findFirst({
    where: eq(schema.givingBatchSequence.organizationId, orgId),
  });
  if (!existingBatchSeq) {
    await db.insert(schema.givingBatchSequence).values({
      organizationId: orgId,
      lastNumber: 0,
    });
  }
}

async function provisionUserWithCredentials(
  db: any,
  orgId: string,
  userDef: {
    email: string;
    name: string;
    role: string;
    pin: string;
    password?: string;
  },
  defaultPassword = "Sachin@2026!",
) {
  const password = userDef.password || defaultPassword;
  const hashedPassword = await hashPassword(password);
  const hashedPin = await hashPassword(userDef.pin);

  let existingUser = await db.query.user.findFirst({
    where: eq(schema.user.email, userDef.email),
  });

  let userId: string;

  if (!existingUser) {
    const [insertedUser] = await db
      .insert(schema.user)
      .values({
        id: crypto.randomUUID(),
        email: userDef.email,
        name: userDef.name,
        emailVerified: true,
        organizationId: orgId,
        role: userDef.role,
        pinHash: hashedPin,
        needsPasswordChange: false,
      })
      .returning();
    userId = insertedUser.id;
  } else {
    userId = existingUser.id;
    await db
      .update(schema.user)
      .set({
        name: userDef.name,
        role: userDef.role,
        organizationId: orgId,
        pinHash: hashedPin,
        emailVerified: true,
      })
      .where(eq(schema.user.id, userId));
  }

  let existingAccount = await db.query.account.findFirst({
    where: and(
      eq(schema.account.userId, userId),
      eq(schema.account.providerId, "credential"),
    ),
  });

  if (!existingAccount) {
    await db.insert(schema.account).values({
      id: crypto.randomUUID(),
      userId,
      providerId: "credential",
      accountId: userId,
      password: hashedPassword,
    });
  } else {
    await db
      .update(schema.account)
      .set({ password: hashedPassword })
      .where(eq(schema.account.id, existingAccount.id));
  }

  // Ensure demo users do not retain stale cross-tenant memberships
  await db
    .delete(schema.churchMember)
    .where(
      and(
        eq(schema.churchMember.userId, userId),
        ne(schema.churchMember.organizationId, orgId),
      ),
    );

  let existingMembership = await db.query.churchMember.findFirst({
    where: and(
      eq(schema.churchMember.userId, userId),
      eq(schema.churchMember.organizationId, orgId),
    ),
  });

  if (!existingMembership) {
    await db.insert(schema.churchMember).values({
      id: crypto.randomUUID(),
      organizationId: orgId,
      userId,
      role: userDef.role,
    });
  } else {
    await db
      .update(schema.churchMember)
      .set({ role: userDef.role })
      .where(eq(schema.churchMember.id, existingMembership.id));
  }

  return userId;
}

export async function seedTenant() {
  const dbUrl = resolveDatabaseUrl();
  console.log(`\n🌱 Starting production tenant provisioning & seeding...`);
  console.log(`🔌 Target Database: ${dbUrl.replace(/:[^:@]+@/, ":***@")}`);

  const { db, pool } = createDrizzleClient(dbUrl);

  try {
    // 1. Verify connection
    const checkRes = await pool.query("SELECT current_database(), current_user, version()");
    console.log(`✅ PostgreSQL connection verified: Database "${checkRes.rows[0].current_database}"`);

    // 2. Organization: sachin / Sachin Community Church
    console.log(`🏢 Provisioning Organization: "Sachin Community Church" (slug: sachin)...`);
    let org = await db.query.organization.findFirst({
      where: eq(schema.organization.slug, "sachin"),
    });

    if (!org) {
      const [insertedOrg] = await db
        .insert(schema.organization)
        .values({
          id: crypto.randomUUID(),
          slug: "sachin",
          name: "Sachin Community Church",
          subscriptionPlan: "GROWTH",
          isActive: true,
          isNetworkHead: true,
          customDomain: "sachin.localhost:3002",
          denomination: "Independent Evangelical",
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
          metadata: {
            city: "Kathmandu",
            country: "Nepal",
            establishedYear: 2018,
            currency: "NPR",
          },
        })
        .returning();
      org = insertedOrg;
      console.log(`   Created organization with ID: ${org.id}`);
    } else {
      console.log(`   Organization already exists with ID: ${org.id}`);
      await db
        .update(schema.organization)
        .set({
          name: "Sachin Community Church",
          subscriptionPlan: "GROWTH",
          isActive: true,
          isNetworkHead: true,
          customDomain: "sachin.localhost:3002",
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        })
        .where(eq(schema.organization.id, org.id));
    }

    // 3. Main Branch for sachin: MAIN-01 / Kathmandu Central Hall
    console.log(`🏛️  Provisioning Main Branch: "Kathmandu Central Hall" (code: MAIN-01)...`);
    let mainBranch = await db.query.branch.findFirst({
      where: and(
        eq(schema.branch.organizationId, org.id),
        eq(schema.branch.code, "MAIN-01"),
      ),
    });

    if (!mainBranch) {
      const [insertedBranch] = await db
        .insert(schema.branch)
        .values({
          id: crypto.randomUUID(),
          organizationId: org.id,
          code: "MAIN-01",
          name: "Kathmandu Central Hall",
          city: "Kathmandu",
          address: "Baluwatar, Kathmandu",
          phone: "+977-1-4412345",
          email: "kathmandu@sachin.org.np",
          isMainBranch: true,
          isActive: true,
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        })
        .returning();
      mainBranch = insertedBranch;
      console.log(`   Created main branch with ID: ${mainBranch.id}`);
    } else {
      console.log(`   Main branch exists with ID: ${mainBranch.id}`);
      await db
        .update(schema.branch)
        .set({
          name: "Kathmandu Central Hall",
          city: "Kathmandu",
          isMainBranch: true,
          isActive: true,
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        })
        .where(eq(schema.branch.id, mainBranch.id));
    }

    await provisionFundsAndLedgersForOrg(db, org.id, mainBranch.id);

    // 4. Provision Central Head Church: grace / Grace Community Central (Network Head)
    console.log(`👑 Provisioning Network Head Church: "Grace Community Central" (slug: grace)...`);
    let headOrg = await db.query.organization.findFirst({
      where: eq(schema.organization.slug, "grace"),
    });

    if (!headOrg) {
      const [insertedHead] = await db
        .insert(schema.organization)
        .values({
          id: crypto.randomUUID(),
          slug: "grace",
          name: "Grace Community Central",
          subscriptionPlan: "ENTERPRISE",
          isActive: true,
          isNetworkHead: true,
          customDomain: "head.localhost:3002",
          denomination: "Grace Reformed Evangelical",
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
          metadata: {
            city: "Kathmandu",
            country: "Nepal",
            networkRole: "HEAD_CHURCH",
          },
        })
        .returning();
      headOrg = insertedHead;
      console.log(`   Created Head Church organization with ID: ${headOrg.id}`);
    } else {
      await db
        .update(schema.organization)
        .set({
          name: "Grace Community Central",
          isNetworkHead: true,
          customDomain: "head.localhost:3002",
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        })
        .where(eq(schema.organization.id, headOrg.id));
    }

    // Main Branch for Head Church
    let headMainBranch = await db.query.branch.findFirst({
      where: and(
        eq(schema.branch.organizationId, headOrg.id),
        eq(schema.branch.code, "HEAD-01"),
      ),
    });

    if (!headMainBranch) {
      const [insertedHeadBranch] = await db
        .insert(schema.branch)
        .values({
          id: crypto.randomUUID(),
          organizationId: headOrg.id,
          code: "HEAD-01",
          name: "Grace Central Headquarters",
          city: "Kathmandu",
          address: "Kathmandu Central Hall, Bagbazar",
          isMainBranch: true,
          isActive: true,
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        })
        .returning();
      headMainBranch = insertedHeadBranch;
    } else {
      await db
        .update(schema.branch)
        .set({
          name: "Grace Central Headquarters",
          city: "Kathmandu",
          isMainBranch: true,
          isActive: true,
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        })
        .where(eq(schema.branch.id, headMainBranch.id));
    }

    await provisionFundsAndLedgersForOrg(db, headOrg.id, headMainBranch.id);

    // 5. Provision Independent Branch Tenants Linked to Head Church
    console.log(`🌐 Provisioning Independent Branch Tenants linked to Central Head Church...`);
    const branchTenantsConfig = [
      {
        slug: "ktm",
        name: "Kathmandu Central Hall",
        code: "KTM-01",
        city: "Kathmandu",
        address: "Baluwatar, Kathmandu",
        phone: "+977-1-4412345",
        pastorEmail: "pastor@ktm.org.np",
        treasurerEmail: "treasurer@ktm.org.np",
        customDomain: "ktm.localhost:3002",
      },
      {
        slug: "lalitpur",
        name: "Lalitpur Grace Fellowship",
        code: "LAL-01",
        city: "Lalitpur",
        address: "Pulchowk, Lalitpur",
        phone: "+977-1-5523456",
        pastorEmail: "pastor@lalitpur.org.np",
        treasurerEmail: "treasurer@lalitpur.org.np",
        customDomain: "lalitpur.localhost:3002",
      },
      {
        slug: "pokhara",
        name: "Pokhara Lakeside Branch",
        code: "POK-01",
        city: "Pokhara",
        address: "Lakeside, Pokhara",
        phone: "+977-61-534567",
        pastorEmail: "pastor@pokhara.org.np",
        treasurerEmail: "treasurer@pokhara.org.np",
        customDomain: "pokhara.localhost:3002",
      },
    ];

    const provisionedBranches: Record<string, any> = {};

    for (const bCfg of branchTenantsConfig) {
      console.log(`   Provisioning Branch Tenant: "${bCfg.name}" (slug: ${bCfg.slug})...`);
      let bOrg = await db.query.organization.findFirst({
        where: eq(schema.organization.slug, bCfg.slug),
      });

      if (!bOrg) {
        const [insertedBOrg] = await db
          .insert(schema.organization)
          .values({
            id: crypto.randomUUID(),
            slug: bCfg.slug,
            name: bCfg.name,
            subscriptionPlan: "GROWTH",
            isActive: true,
            parentOrganizationId: headOrg.id,
            isNetworkHead: false,
            customDomain: bCfg.customDomain,
            denomination: "Grace Reformed Evangelical",
            umbrellaVisibility: false,
            umbrellaVisibleFields: {},
            metadata: {
              city: bCfg.city,
              country: "Nepal",
              parentSlug: "grace",
            },
          })
          .returning();
        bOrg = insertedBOrg;
      } else {
        await db
          .update(schema.organization)
          .set({
            name: bCfg.name,
            parentOrganizationId: headOrg.id,
            isNetworkHead: false,
            customDomain: bCfg.customDomain,
            umbrellaVisibility: false,
            umbrellaVisibleFields: {},
          })
          .where(eq(schema.organization.id, bOrg.id));
      }

      let bBranch = await db.query.branch.findFirst({
        where: and(
          eq(schema.branch.organizationId, bOrg.id),
          eq(schema.branch.code, bCfg.code),
        ),
      });

      if (!bBranch) {
        const [insertedBBranch] = await db
          .insert(schema.branch)
          .values({
            id: crypto.randomUUID(),
            organizationId: bOrg.id,
            code: bCfg.code,
            name: bCfg.name,
            city: bCfg.city,
            address: bCfg.address,
            phone: bCfg.phone,
            isMainBranch: true,
            isActive: true,
            umbrellaVisibility: false,
            umbrellaVisibleFields: {},
          })
          .returning();
        bBranch = insertedBBranch;
      } else {
        await db
          .update(schema.branch)
          .set({
            name: bCfg.name,
            city: bCfg.city,
            isMainBranch: true,
            isActive: true,
            umbrellaVisibility: false,
            umbrellaVisibleFields: {},
          })
          .where(eq(schema.branch.id, bBranch.id));
      }

      await provisionFundsAndLedgersForOrg(db, bOrg.id, bBranch.id);

      // Provision Branch Pastor & Treasurer
      await provisionUserWithCredentials(db, bOrg.id, {
        email: bCfg.pastorEmail,
        name: `${bCfg.city} Branch Pastor`,
        role: "BRANCH_HEAD",
        pin: "4321",
      });

      await provisionUserWithCredentials(db, bOrg.id, {
        email: bCfg.treasurerEmail,
        name: `${bCfg.city} Branch Treasurer`,
        role: "TREASURER",
        pin: "5678",
      });

      provisionedBranches[bCfg.slug] = {
        organization: bOrg,
        mainBranch: bBranch,
      };
    }

    // 6. Users with Better Auth Compliant Credentials for sachin & grace
    console.log(`👥 Provisioning Users & Credentials with Better Auth hashing...`);
    const defaultPassword = "Sachin@2026!";

    const usersToProvision = [
      {
        email: "pastor@sachin.org.np",
        name: "Senior Pastor Sachin Shrestha",
        role: "PASTOR",
        pin: "1234",
        orgId: org.id,
      },
      {
        email: "head@sachin.org.np",
        name: "Senior Pastor Sachin (Head Church)",
        role: "PASTOR",
        pin: "1234",
        orgId: org.id,
      },
      {
        email: "pastor@grace.org.np",
        name: "Pastor Sachin (Grace Demo)",
        role: "PASTOR",
        pin: "1234",
        orgId: headOrg.id,
      },
      {
        email: "head@grace.org.np",
        name: "Senior Pastor (Head Church)",
        role: "PASTOR",
        pin: "1234",
        orgId: headOrg.id,
      },
      {
        email: "pastor@head.org.np",
        name: "Head Church Pastor",
        role: "PASTOR",
        pin: "1234",
        orgId: headOrg.id,
      },
      {
        email: "treasurer@sachin.org.np",
        name: "Church Treasurer",
        role: "TREASURER",
        pin: "5678",
        orgId: org.id,
      },
      {
        email: "treasurer@grace.org.np",
        name: "Church Treasurer (Grace Demo)",
        role: "TREASURER",
        pin: "5678",
        orgId: headOrg.id,
      },
      {
        email: "branchhead@sachin.org.np",
        name: "Kathmandu Branch Head",
        role: "BRANCH_HEAD",
        pin: "4321",
        orgId: org.id,
      },
      {
        email: "ktm.pastor@grace.org.np",
        name: "Kathmandu Branch Pastor (Demo)",
        role: "BRANCH_HEAD",
        pin: "4321",
        orgId: provisionedBranches["ktm"].organization.id,
      },
      {
        email: "lalitpur.pastor@grace.org.np",
        name: "Lalitpur Branch Pastor (Demo)",
        role: "BRANCH_HEAD",
        pin: "4321",
        orgId: provisionedBranches["lalitpur"].organization.id,
      },
      {
        email: "pokhara.pastor@grace.org.np",
        name: "Pokhara Branch Pastor (Demo)",
        role: "BRANCH_HEAD",
        pin: "4321",
        orgId: provisionedBranches["pokhara"].organization.id,
      },
      {
        email: "barnabas@grace.org.np",
        name: "Barnabas Gurung",
        role: "MEMBER",
        pin: "1111",
        orgId: headOrg.id,
      },
      {
        email: "timothy@grace.org.np",
        name: "Timothy Gurung",
        role: "MEMBER",
        pin: "2222",
        orgId: headOrg.id,
      },
      {
        email: "member@sachin.org.np",
        name: "Sachin Church Member",
        role: "MEMBER",
        pin: "3333",
        orgId: org.id,
      },
    ];

    for (const u of usersToProvision) {
      await provisionUserWithCredentials(db, u.orgId, u, defaultPassword);
    }

    // 6b. Provision Platform Super Admin (organizationId: null)
    const superAdminEmail = (
      process.env.SUPER_ADMIN_EMAIL || "superadmin@churchkhata.org.np"
    )
      .toLowerCase()
      .trim();
    const superAdminPassword =
      process.env.SUPER_ADMIN_PASSWORD || defaultPassword;
    const superAdminHashedPassword = await hashPassword(superAdminPassword);

    const existingSuperAdmin = await db.query.user.findFirst({
      where: eq(schema.user.email, superAdminEmail),
    });

    let superAdminUserId: string;
    if (!existingSuperAdmin) {
      const [insertedSuperAdmin] = await db
        .insert(schema.user)
        .values({
          id: crypto.randomUUID(),
          email: superAdminEmail,
          name: "Church Khata Super Admin",
          emailVerified: true,
          organizationId: null,
          role: "SUPER_ADMIN",
          banned: false,
          needsPasswordChange: false,
        })
        .returning();
      superAdminUserId = insertedSuperAdmin.id;
    } else {
      superAdminUserId = existingSuperAdmin.id;
      await db
        .update(schema.user)
        .set({
          name: "Church Khata Super Admin",
          role: "SUPER_ADMIN",
          organizationId: null,
          emailVerified: true,
          banned: false,
          needsPasswordChange: false,
        })
        .where(eq(schema.user.id, superAdminUserId));
    }

    const existingSuperAdminAccount = await db.query.account.findFirst({
      where: and(
        eq(schema.account.userId, superAdminUserId),
        eq(schema.account.providerId, "credential"),
      ),
    });

    if (!existingSuperAdminAccount) {
      await db.insert(schema.account).values({
        id: crypto.randomUUID(),
        userId: superAdminUserId,
        providerId: "credential",
        accountId: superAdminUserId,
        password: superAdminHashedPassword,
      });
    } else {
      await db
        .update(schema.account)
        .set({ password: superAdminHashedPassword })
        .where(eq(schema.account.id, existingSuperAdminAccount.id));
    }
    console.log(`   Provisioned Platform Super Admin: ${superAdminEmail}`);

    // 7. Provision Sample Church Member in schema.member (Default hidden)
    console.log(`👤 Provisioning Sample Church Member (Default hidden)...`);
    let sampleMember = await db.query.member.findFirst({
      where: and(
        eq(schema.member.organizationId, org.id),
        eq(schema.member.memberCode, "MEM-001"),
      ),
    });

    if (!sampleMember) {
      const [insertedMember] = await db
        .insert(schema.member)
        .values({
          id: crypto.randomUUID(),
          organizationId: org.id,
          branchId: mainBranch.id,
          memberCode: "MEM-001",
          fullName: "Barnabas Gurung",
          email: "barnabas@grace.org.np",
          phone: "+977-9841234567",
          memberStatus: "ACTIVE",
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        })
        .returning();
      sampleMember = insertedMember;
      console.log(`   Created sample member with ID: ${sampleMember.id}`);
    } else {
      await db
        .update(schema.member)
        .set({
          fullName: "Barnabas Gurung",
          branchId: mainBranch.id,
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
        })
        .where(eq(schema.member.id, sampleMember.id));
    }

    console.log(`\n🎉 Tenant provisioning & seeding completed successfully!\n`);
    console.log(`========================================================================`);
    console.log(`CENTRAL NETWORK HEAD CHURCH:`);
    console.log(`  Name:   Grace Community Central`);
    console.log(`  Slug:   grace`);
    console.log(`  Domain: head.localhost:3002`);
    console.log(`------------------------------------------------------------------------`);
    console.log(`INDEPENDENT BRANCH TENANTS (Linked via parentOrganizationId):`);
    console.log(`  1. Kathmandu:  ktm.localhost:3002      (Kathmandu Central Hall)`);
    console.log(`  2. Lalitpur:   lalitpur.localhost:3002 (Lalitpur Grace Fellowship)`);
    console.log(`  3. Pokhara:    pokhara.localhost:3002  (Pokhara Lakeside Branch)`);
    console.log(`========================================================================\n`);

    return {
      organization: org,
      mainBranch,
      users: usersToProvision,
      superAdmin: {
        id: superAdminUserId,
        email: superAdminEmail,
        role: "SUPER_ADMIN",
      },
      headChurch: headOrg,
      branchTenants: provisionedBranches,
      sampleMember,
    };
  } finally {
    await pool.end();
  }
}

if (
  (typeof require !== "undefined" && require.main === module) ||
  (typeof process !== "undefined" && process.argv[1] && /seed(\.ts|\.js)?$/.test(process.argv[1]))
) {
  seedTenant()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Seed failed:", err);
      process.exit(1);
    });
}
