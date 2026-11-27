import { Injectable, Inject, Optional } from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, desc } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface AttendanceRecord {
  id: string;
  organizationId: string;
  branchId?: string | null;
  serviceDate: string;
  serviceDateBs: string;
  serviceType: string;
  headcountMen: number;
  headcountWomen: number;
  headcountChildren: number;
  headcountVisitors: number;
  totalAttendance: number;
  notes?: string | null;
}

@Injectable()
export class AttendanceRepository {
  private inMemoryAttendance: AttendanceRecord[] = [
    {
      id: "att-1",
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      serviceDate: "2026-11-21",
      serviceDateBs: "2083-08-06",
      serviceType: "Saturday Morning Worship",
      headcountMen: 78,
      headcountWomen: 94,
      headcountChildren: 42,
      headcountVisitors: 16,
      totalAttendance: 230,
    },
  ];

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async findAll(organizationId: string): Promise<AttendanceRecord[]> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        const rows = await this.db
          .select()
          .from(schema.serviceAttendance)
          .where(eq(schema.serviceAttendance.organizationId, resolved.organizationId))
          .orderBy(desc(schema.serviceAttendance.serviceDate));
        return rows.map((r) => ({
          id: r.id,
          organizationId: r.organizationId,
          branchId: r.branchId,
          serviceDate: r.serviceDate,
          serviceDateBs: r.serviceDateBs,
          serviceType: r.serviceType,
          headcountMen: r.headcountMen,
          headcountWomen: r.headcountWomen,
          headcountChildren: r.headcountChildren,
          headcountVisitors: r.headcountVisitors,
          totalAttendance: r.totalAttendance,
          notes: r.notes,
        }));
      } catch (err) {
        // Fallback
      }
    }
    return this.inMemoryAttendance.filter((a) => a.organizationId === organizationId);
  }

  async create(record: AttendanceRecord): Promise<AttendanceRecord> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, record.organizationId, record.branchId || undefined);
        await this.db.insert(schema.serviceAttendance).values({
          id: record.id,
          organizationId: resolved.organizationId,
          branchId: resolved.branchId || null,
          serviceDate: record.serviceDate,
          serviceDateBs: record.serviceDateBs,
          serviceType: record.serviceType,
          headcountMen: record.headcountMen,
          headcountWomen: record.headcountWomen,
          headcountChildren: record.headcountChildren,
          headcountVisitors: record.headcountVisitors,
          totalAttendance: record.totalAttendance,
          notes: record.notes,
        });
      } catch (err) {
        // Fallback
      }
    }
    this.inMemoryAttendance.push(record);
    return record;
  }
}
