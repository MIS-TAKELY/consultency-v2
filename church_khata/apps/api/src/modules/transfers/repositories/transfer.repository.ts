import { Injectable, Inject, Optional } from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, desc } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface TransferRecord {
  id: string;
  organizationId: string;
  memberId: string;
  sourceBranchId: string;
  targetBranchId?: string | null;
  targetChurchName?: string | null;
  reason?: string | null;
  status: "PENDING_CLEARANCE" | "CLEARED" | "OUTSTANDING_PLEDGE_NOTED" | "COMPLETED" | "REJECTED";
  financialCleared: boolean;
  outstandingLiabilityNote?: string | null;
  pastoralAttestation?: string | null;
  pastorId?: string | null;
  digitalSignatureHash?: string | null;
  clearanceCertificateUrl?: string | null;
  effectiveDateBs?: string | null;
  completedAt?: Date | null;
  createdAt?: Date;
}

@Injectable()
export class TransferRepository {
  private inMemoryTransfers: Map<string, TransferRecord> = new Map([
    [
      "tr-101",
      {
        id: "tr-101",
        organizationId: "default-tenant",
        memberId: "mem-101",
        sourceBranchId: "branch-ktm",
        targetBranchId: "branch-pkr",
        targetChurchName: "Pokhara Lakeside Branch",
        reason: "Job transfer to Pokhara",
        status: "CLEARED",
        financialCleared: true,
        pastoralAttestation: "Brother Timothy has been in good standing.",
        effectiveDateBs: "2083-08-01",
        createdAt: new Date(),
      },
    ],
  ]);

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async findById(id: string): Promise<TransferRecord | null> {
    if (this.db) {
      try {
        const rows = await this.db
          .select()
          .from(schema.transferRequest)
          .where(eq(schema.transferRequest.id, id))
          .limit(1);
        if (rows.length > 0) {
          const r = rows[0];
          return {
            id: r.id,
            organizationId: r.organizationId,
            memberId: r.memberId,
            sourceBranchId: r.sourceBranchId,
            targetBranchId: r.targetBranchId,
            targetChurchName: r.targetChurchName,
            reason: r.reason,
            status: r.status as any,
            financialCleared: r.financialCleared,
            outstandingLiabilityNote: r.outstandingLiabilityNote,
            pastoralAttestation: r.pastoralAttestation,
            pastorId: r.pastorId,
            digitalSignatureHash: r.digitalSignatureHash,
            clearanceCertificateUrl: r.clearanceCertificateUrl,
            effectiveDateBs: r.effectiveDateBs,
            completedAt: r.completedAt,
            createdAt: r.createdAt,
          };
        }
      } catch (err) {
        // Fallback
      }
    }
    return this.inMemoryTransfers.get(id) || null;
  }

  async findAll(organizationId: string): Promise<TransferRecord[]> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        const rows = await this.db
          .select()
          .from(schema.transferRequest)
          .where(eq(schema.transferRequest.organizationId, resolved.organizationId))
          .orderBy(desc(schema.transferRequest.createdAt));
        if (rows.length > 0) {
          return rows.map((r) => ({
            id: r.id,
            organizationId: r.organizationId,
            memberId: r.memberId,
            sourceBranchId: r.sourceBranchId,
            targetBranchId: r.targetBranchId,
            targetChurchName: r.targetChurchName,
            reason: r.reason,
            status: r.status as any,
            financialCleared: r.financialCleared,
            outstandingLiabilityNote: r.outstandingLiabilityNote,
            pastoralAttestation: r.pastoralAttestation,
            pastorId: r.pastorId,
            digitalSignatureHash: r.digitalSignatureHash,
            clearanceCertificateUrl: r.clearanceCertificateUrl,
            effectiveDateBs: r.effectiveDateBs,
            completedAt: r.completedAt,
            createdAt: r.createdAt,
          }));
        }
      } catch (err) {
        // Fallback
      }
    }
    return Array.from(this.inMemoryTransfers.values()).filter(
      (t) => t.organizationId === organizationId,
    );
  }

  async create(record: TransferRecord): Promise<TransferRecord> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, record.organizationId);
        const orgId = resolved.organizationId;
        const sourceBranchId = resolved.branchId || record.sourceBranchId;
        await this.db.insert(schema.transferRequest).values({
          id: record.id,
          organizationId: orgId,
          memberId: record.memberId,
          sourceBranchId,
          targetBranchId: record.targetBranchId,
          targetChurchName: record.targetChurchName,
          reason: record.reason,
          status: record.status as any,
          financialCleared: record.financialCleared,
          outstandingLiabilityNote: record.outstandingLiabilityNote,
          pastoralAttestation: record.pastoralAttestation,
          pastorId: record.pastorId,
          digitalSignatureHash: record.digitalSignatureHash,
          clearanceCertificateUrl: record.clearanceCertificateUrl,
          effectiveDateBs: record.effectiveDateBs,
        });
      } catch (err) {
        // Fallback
      }
    }
    this.inMemoryTransfers.set(record.id, record);
    return record;
  }

  async update(id: string, partial: Partial<TransferRecord>): Promise<TransferRecord | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated = { ...existing, ...partial };
    if (this.db) {
      try {
        await this.db
          .update(schema.transferRequest)
          .set({
            status: updated.status as any,
            financialCleared: updated.financialCleared,
            outstandingLiabilityNote: updated.outstandingLiabilityNote,
            pastoralAttestation: updated.pastoralAttestation,
            digitalSignatureHash: updated.digitalSignatureHash,
            clearanceCertificateUrl: updated.clearanceCertificateUrl,
            completedAt: updated.completedAt,
            updatedAt: new Date(),
          })
          .where(eq(schema.transferRequest.id, id));
      } catch (err) {
        // Fallback
      }
    }
    this.inMemoryTransfers.set(id, updated);
    return updated;
  }
}
