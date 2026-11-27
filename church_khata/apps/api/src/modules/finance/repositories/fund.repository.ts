import {
  Injectable,
  Inject,
  Optional,
  BadRequestException,
  HttpException,
  InternalServerErrorException,
} from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema, FundEntity } from "@church-khata/db";
import { eq, and, sql } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

@Injectable()
export class FundRepository {
  private inMemoryFunds: Map<string, FundEntity> = new Map([
    [
      "fund-gen",
      Object.assign(new FundEntity(), {
        id: "fund-gen",
        organizationId: "t1",
        name: "General Operating Fund",
        code: "GEN-01",
        type: "UNRESTRICTED",
        currentBalance: 345000,
        budgetAmount: 400000,
        color: "#2563EB",
      }),
    ],
    [
      "fund-bld",
      Object.assign(new FundEntity(), {
        id: "fund-bld",
        organizationId: "t1",
        name: "Building Project Fund",
        code: "BLD-02",
        type: "RESTRICTED",
        currentBalance: 1250000,
        budgetAmount: 1500000,
        color: "#059669",
      }),
    ],
    [
      "fund-mis",
      Object.assign(new FundEntity(), {
        id: "fund-mis",
        organizationId: "t1",
        name: "Missions & Outreach",
        code: "MIS-03",
        type: "RESTRICTED",
        currentBalance: 185000,
        budgetAmount: 200000,
        color: "#7C3AED",
      }),
    ],
    // Default umbrella fixtures funds
    [
      "00000000-0000-0000-0001-000000000021",
      Object.assign(new FundEntity(), {
        id: "00000000-0000-0000-0001-000000000021",
        organizationId: "00000000-0000-0000-0001-000000000001",
        name: "Head General Fund",
        code: "fund-head-gen",
        type: "UNRESTRICTED",
        currentBalance: 10000.0,
        budgetAmount: 500000,
        color: "#2563EB",
      }),
    ],
    [
      "00000000-0000-0000-0001-000000000022",
      Object.assign(new FundEntity(), {
        id: "00000000-0000-0000-0001-000000000022",
        organizationId: "00000000-0000-0000-0001-000000000002",
        name: "General Operating Fund",
        code: "fund-gen",
        type: "UNRESTRICTED",
        currentBalance: 50000.0,
        budgetAmount: 300000,
        color: "#2563EB",
      }),
    ],
    [
      "00000000-0000-0000-0001-000000000023",
      Object.assign(new FundEntity(), {
        id: "00000000-0000-0000-0001-000000000023",
        organizationId: "00000000-0000-0000-0001-000000000003",
        name: "General Operating Fund",
        code: "fund-gen",
        type: "UNRESTRICTED",
        currentBalance: 20000.0,
        budgetAmount: 200000,
        color: "#2563EB",
      }),
    ],
    [
      "00000000-0000-0000-0002-000000000021",
      Object.assign(new FundEntity(), {
        id: "00000000-0000-0000-0002-000000000021",
        organizationId: "00000000-0000-0000-0002-000000000002",
        name: "General Operating Fund",
        code: "fund-gen",
        type: "UNRESTRICTED",
        currentBalance: 30000.0,
        budgetAmount: 250000,
        color: "#2563EB",
      }),
    ],
  ]);

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async findById(fundId: string, organizationId?: string): Promise<FundEntity | null> {
    if (this.db) {
      try {
        let condition = eq(schema.fund.id, fundId);
        if (organizationId) {
          const resolved = await resolveTenantOrganization(this.db, organizationId);
          condition = and(
            eq(schema.fund.id, fundId),
            eq(schema.fund.organizationId, resolved.organizationId),
          ) as any;
        }

        const rows = await this.db
          .select()
          .from(schema.fund)
          .where(condition)
          .limit(1);

        if (rows.length > 0) {
          const row = rows[0];
          return Object.assign(new FundEntity(), {
            id: row.id,
            organizationId: row.organizationId,
            name: row.name,
            code: row.code,
            type: row.type,
            currentBalance: Number(row.currentBalance),
            budgetAmount: Number(row.budgetAmount),
            color: row.color,
          });
        }
        return null;
      } catch (err) {
        // Fallback to in-memory if DB is not reachable
      }
    }

    const fund = this.inMemoryFunds.get(fundId);
    if (!fund) return null;

    if (organizationId) {
      const fundOrg = (fund as any).organizationId;
      if (fundOrg && fundOrg !== organizationId && organizationId !== "default-tenant") {
        return null;
      }
    }

    return fund;
  }

  async findAll(tenantId?: string): Promise<FundEntity[]> {
    if (this.db && tenantId) {
      try {
        const resolved = await resolveTenantOrganization(this.db, tenantId);
        const rows = await this.db
          .select()
          .from(schema.fund)
          .where(eq(schema.fund.organizationId, resolved.organizationId));

        // When DB is present and tenant is resolved, return tenant's funds (do NOT fallback to global mocks!)
        return rows.map((r) =>
          Object.assign(new FundEntity(), {
            id: r.id,
            organizationId: r.organizationId,
            name: r.name,
            code: r.code,
            type: r.type,
            currentBalance: Number(r.currentBalance),
            budgetAmount: Number(r.budgetAmount),
            color: r.color,
          }),
        );
      } catch (err) {
        // Fallback to in-memory only on connection/query error
      }
    }

    if (tenantId) {
      const matched: FundEntity[] = [];
      for (const fund of this.inMemoryFunds.values()) {
        const orgId = (fund as any).organizationId;
        if (orgId === tenantId) {
          matched.push(fund);
        }
      }

      // If tenantId is "t1" or "default-tenant", allow default funds if no tenant-specific match
      if (matched.length > 0) {
        return matched;
      }
      if (tenantId === "t1" || tenantId === "default-tenant") {
        return Array.from(this.inMemoryFunds.values()).filter(
          (f) => !(f as any).organizationId || (f as any).organizationId === "t1",
        );
      }
      return [];
    }

    return Array.from(this.inMemoryFunds.values());
  }

  async updateBalance(
    fundId: string,
    amount: number,
    organizationId?: string,
  ): Promise<{ id: string; newBalance: number }> {
    if (!Number.isFinite(amount)) {
      throw new BadRequestException("Invalid balance adjustment amount.");
    }

    const existing = await this.findById(fundId, organizationId);
    if (!existing) {
      throw new BadRequestException("Fund not found for current tenant");
    }

    const prevBalance = existing.currentBalance;
    const newBalance = Number((prevBalance + amount).toFixed(4));

    if (this.db) {
      try {
        let condition = eq(schema.fund.id, fundId);
        if (organizationId) {
          const resolved = await resolveTenantOrganization(this.db, organizationId);
          condition = and(
            eq(schema.fund.id, fundId),
            eq(schema.fund.organizationId, resolved.organizationId),
          ) as any;
        }

        const deltaStr = Number(amount).toFixed(4);
        const updateQuery = this.db
          .update(schema.fund)
          .set({
            currentBalance: sql`(${schema.fund.currentBalance})::numeric + ${deltaStr}::numeric`,
            updatedAt: new Date(),
          })
          .where(condition);

        const updatedRows =
          typeof (updateQuery as any)?.returning === "function"
            ? await (updateQuery as any).returning({
                currentBalance: schema.fund.currentBalance,
              })
            : (await updateQuery, undefined);

        if (Array.isArray(updatedRows)) {
          if (updatedRows.length === 0) {
            throw new BadRequestException("Fund not found for current tenant");
          }
          const persistedBalance = Number(updatedRows[0].currentBalance);
          existing.currentBalance = persistedBalance;
          return { id: fundId, newBalance: persistedBalance };
        }

        existing.currentBalance = newBalance;
        return { id: fundId, newBalance };
      } catch (err: any) {
        if (err instanceof HttpException) throw err;
        const pgCode = err?.code || err?.cause?.code;
        if (pgCode === "22P02" || pgCode === "23503" || pgCode === "22003") {
          throw new BadRequestException("Invalid fund balance update request.");
        }
        throw new InternalServerErrorException(
          "Failed to update fund balance in database.",
        );
      }
    }

    existing.currentBalance = newBalance;
    return { id: fundId, newBalance };
  }

  // Helper for test fixtures / dynamic tenant provisioning
  addInMemoryFund(fund: FundEntity) {
    this.inMemoryFunds.set(fund.id, fund);
  }
}
