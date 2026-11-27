import { Injectable, Inject, Optional } from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, desc } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface PastoralCaseRecord {
  id: string;
  organizationId: string;
  branchId?: string | null;
  memberId: string;
  assignedPastorId?: string | null;
  title: string;
  category: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "FOLLOW_UP_NEEDED" | "RESOLVED";
  notes?: string | null;
  followUpDateBs?: string | null;
  overdueDays?: number | null;
  resolvedAt?: Date | null;
  createdAt?: Date;
}

@Injectable()
export class PastoralCareRepository {
  private inMemoryCases: PastoralCaseRecord[] = [
    {
      id: "case-1",
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      memberId: "mem-101",
      title: "Hospital Visitation - Elder Barnabas",
      category: "HOSPITAL",
      priority: "HIGH",
      status: "OPEN",
      overdueDays: 2,
      followUpDateBs: "2083-08-08",
      createdAt: new Date(),
    },
  ];

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async findAll(organizationId: string): Promise<PastoralCaseRecord[]> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        const rows = await this.db
          .select()
          .from(schema.pastoralCase)
          .where(eq(schema.pastoralCase.organizationId, resolved.organizationId))
          .orderBy(desc(schema.pastoralCase.createdAt));
        if (rows.length > 0) {
          return rows.map((r) => ({
            id: r.id,
            organizationId: r.organizationId,
            branchId: r.branchId,
            memberId: r.memberId,
            assignedPastorId: r.assignedPastorId,
            title: r.title,
            category: r.category,
            priority: r.priority as any,
            status: r.status as any,
            notes: r.notes,
            followUpDateBs: r.followUpDateBs,
            overdueDays: r.overdueDays,
            resolvedAt: r.resolvedAt,
            createdAt: r.createdAt,
          }));
        }
      } catch (err) {
        // Fallback
      }
    }
    return this.inMemoryCases.filter((c) => c.organizationId === organizationId);
  }

  async create(record: PastoralCaseRecord): Promise<PastoralCaseRecord> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, record.organizationId, record.branchId || undefined);
        await this.db.insert(schema.pastoralCase).values({
          id: record.id,
          organizationId: resolved.organizationId,
          branchId: resolved.branchId || null,
          memberId: record.memberId,
          assignedPastorId: record.assignedPastorId,
          title: record.title,
          category: record.category,
          priority: record.priority as any,
          status: record.status as any,
          notes: record.notes,
          followUpDateBs: record.followUpDateBs,
          overdueDays: record.overdueDays || 0,
        });
      } catch (err) {
        // Fallback
      }
    }
    this.inMemoryCases.push(record);
    return record;
  }
}
