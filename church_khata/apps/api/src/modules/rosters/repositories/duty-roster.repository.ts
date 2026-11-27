import { Injectable, Inject, Optional } from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, desc } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface DutyRosterRecord {
  id: string;
  organizationId: string;
  branchId?: string | null;
  serviceDate: string;
  serviceDateBs: string;
  roleName: string;
  assignedMemberId?: string | null;
  assignedMemberName: string;
  status: "CONFIRMED" | "SWAP_REQUESTED" | "SWAP_COMPLETED" | "ABSENT";
  swapWithMemberId?: string | null;
  swapWithMemberName?: string | null;
  swapReason?: string | null;
  notes?: string | null;
}

@Injectable()
export class DutyRosterRepository {
  private inMemoryRosters: DutyRosterRecord[] = [
    {
      id: "ros-1",
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      serviceDate: "2026-11-28",
      serviceDateBs: "2083-08-13",
      roleName: "WORSHIP_LEADER",
      assignedMemberName: "Timothy Gurung",
      status: "SWAP_REQUESTED",
      swapWithMemberName: "David Magar",
      swapReason: "College exams scheduled on Saturday morning",
    },
    {
      id: "ros-2",
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      serviceDate: "2026-11-28",
      serviceDateBs: "2083-08-13",
      roleName: "USHER",
      assignedMemberName: "Grace Gurung",
      status: "CONFIRMED",
    },
  ];

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async findAll(organizationId: string): Promise<DutyRosterRecord[]> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        const rows = await this.db
          .select()
          .from(schema.dutyRoster)
          .where(eq(schema.dutyRoster.organizationId, resolved.organizationId))
          .orderBy(desc(schema.dutyRoster.serviceDate));
        if (rows.length > 0) {
          return rows.map((r) => ({
            id: r.id,
            organizationId: r.organizationId,
            branchId: r.branchId,
            serviceDate: r.serviceDate,
            serviceDateBs: r.serviceDateBs,
            roleName: r.roleName,
            assignedMemberId: r.assignedMemberId,
            assignedMemberName: r.assignedMemberName,
            status: r.status as any,
            swapWithMemberId: r.swapWithMemberId,
            swapWithMemberName: r.swapWithMemberName,
            swapReason: r.swapReason,
            notes: r.notes,
          }));
        }
      } catch (err) {
        // Fallback
      }
    }
    return this.inMemoryRosters.filter((r) => r.organizationId === organizationId);
  }

  async findById(id: string): Promise<DutyRosterRecord | null> {
    const list = await this.findAll("default-tenant");
    return list.find((r) => r.id === id) || null;
  }

  async requestSwap(
    id: string,
    swapWithMemberName: string,
    reason: string,
  ): Promise<DutyRosterRecord | null> {
    if (this.db) {
      try {
        await this.db
          .update(schema.dutyRoster)
          .set({
            status: "SWAP_REQUESTED",
            swapWithMemberName,
            swapReason: reason,
            updatedAt: new Date(),
          })
          .where(eq(schema.dutyRoster.id, id));
      } catch (err) {
        // Fallback
      }
    }

    const item = this.inMemoryRosters.find((r) => r.id === id);
    if (item) {
      item.status = "SWAP_REQUESTED";
      item.swapWithMemberName = swapWithMemberName;
      item.swapReason = reason;
      return item;
    }
    return null;
  }
}
