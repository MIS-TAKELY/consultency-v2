import { Injectable, Inject, Optional } from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, desc } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface ApprovalItemRecord {
  id: string;
  organizationId: string;
  branchId?: string | null;
  type: "EXPENSE" | "MEMBERSHIP" | "TRANSFER" | "BUDGET";
  title: string;
  requestedById?: string | null;
  requestedByName: string;
  amount?: number | null;
  thresholdAmount?: number | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  actionDateBs?: string | null;
  resolvedById?: string | null;
  resolutionNotes?: string | null;
  createdAt?: Date;
}

@Injectable()
export class ApprovalsRepository {
  private inMemoryApprovals: ApprovalItemRecord[] = [
    {
      id: "appr-1",
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      type: "EXPENSE",
      title: "Audio Mixer Repair (Sound Desk)",
      requestedByName: "Deacon Philip",
      amount: 14500,
      thresholdAmount: 10000,
      status: "PENDING",
      actionDateBs: "2083-08-04",
      createdAt: new Date(),
    },
    {
      id: "appr-2",
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      type: "TRANSFER",
      title: "Branch Transfer Clearance - Timothy Gurung",
      requestedByName: "Pastor Samuel",
      status: "PENDING",
      actionDateBs: "2083-08-05",
      createdAt: new Date(),
    },
  ];

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async findAll(organizationId: string): Promise<ApprovalItemRecord[]> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        const rows = await this.db
          .select()
          .from(schema.approvalInbox)
          .where(eq(schema.approvalInbox.organizationId, resolved.organizationId))
          .orderBy(desc(schema.approvalInbox.createdAt));
        if (rows.length > 0) {
          return rows.map((r) => ({
            id: r.id,
            organizationId: r.organizationId,
            branchId: r.branchId,
            type: r.type as any,
            title: r.title,
            requestedById: r.requestedById,
            requestedByName: r.requestedByName,
            amount: r.amount ? Number(r.amount) : null,
            thresholdAmount: r.thresholdAmount ? Number(r.thresholdAmount) : null,
            status: r.status as any,
            actionDateBs: r.actionDateBs,
            resolvedById: r.resolvedById,
            resolutionNotes: r.resolutionNotes,
            createdAt: r.createdAt,
          }));
        }
      } catch (err) {
        // Fallback
      }
    }
    return this.inMemoryApprovals.filter((a) => a.organizationId === organizationId);
  }

  async findById(id: string): Promise<ApprovalItemRecord | null> {
    const list = await this.findAll("default-tenant");
    return list.find((a) => a.id === id) || null;
  }

  async resolve(
    id: string,
    status: "APPROVED" | "REJECTED",
    resolvedById?: string,
    notes?: string,
  ): Promise<ApprovalItemRecord | null> {
    if (this.db) {
      try {
        await this.db
          .update(schema.approvalInbox)
          .set({
            status: status as any,
            resolvedById,
            resolutionNotes: notes,
            updatedAt: new Date(),
          })
          .where(eq(schema.approvalInbox.id, id));
      } catch (err) {
        // Fallback
      }
    }

    const item = this.inMemoryApprovals.find((a) => a.id === id);
    if (item) {
      item.status = status;
      item.resolvedById = resolvedById;
      item.resolutionNotes = notes;
      return item;
    }
    return null;
  }
}
