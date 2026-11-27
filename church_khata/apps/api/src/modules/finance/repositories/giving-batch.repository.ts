import { Injectable, Inject, Optional } from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, desc } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface CreateGivingBatchInput {
  organizationId: string;
  branchId?: string;
  batchNo: string;
  serviceDate: string;
  dateBs?: string;
  fiscalYearBs?: string;
  monthBs?: number;
  label: string;
  cashCounted?: number;
  digitalCounted?: number;
  createdById: string;
  counter2UserId?: string;
  notes?: string;
}

@Injectable()
export class GivingBatchRepository {
  private inMemoryBatches: any[] = [];
  private inMemoryContributions: any[] = [];

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async createBatch(input: CreateGivingBatchInput) {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(
          this.db,
          input.organizationId,
          input.branchId,
        );
        const [batch] = await this.db
          .insert(schema.givingBatch)
          .values({
            organizationId: resolved.organizationId,
            branchId: resolved.branchId || null,
            batchNo: input.batchNo,
            serviceDate: input.serviceDate,
            dateBs: input.dateBs,
            fiscalYearBs: input.fiscalYearBs,
            monthBs: input.monthBs,
            label: input.label,
            status: "POSTED",
            cashCounted: input.cashCounted?.toFixed(4),
            digitalCounted: input.digitalCounted?.toFixed(4),
            createdById: input.createdById,
            counter2UserId: input.counter2UserId,
            notes: input.notes,
          })
          .returning();
        return batch;
      } catch (err) {
        // Fallback
      }
    }

    const mock = {
      id: `batch-${Date.now()}`,
      ...input,
      status: "POSTED",
      createdAt: new Date(),
    };
    this.inMemoryBatches.push(mock);
    return mock;
  }

  async findAll(organizationId: string) {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        return await this.db
          .select()
          .from(schema.givingBatch)
          .where(eq(schema.givingBatch.organizationId, resolved.organizationId))
          .orderBy(desc(schema.givingBatch.createdAt));
      } catch (err) {
        // Fallback
      }
    }
    return this.inMemoryBatches.filter((b) => b.organizationId === organizationId);
  }
}
