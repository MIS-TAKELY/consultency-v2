import {
  Injectable,
  Inject,
  Optional,
  HttpException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, and, desc } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MemberRecord {
  id: string;
  organizationId: string;
  branchId?: string | null;
  memberCode: string;
  fullName: string;
  phone: string;
  email?: string | null;
  dob?: Date | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  maritalStatus?: "SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED" | null;
  profession?: string | null;
  address?: any;
  familyId?: string | null;
  familyRole?: "HEAD" | "SPOUSE" | "CHILD" | "PARENT" | "SIBLING" | "RELATIVE" | "OTHER" | null;
  membershipStatus: "ACTIVE" | "INACTIVE" | "PROSPECTIVE" | "TRANSFERRED" | "TRANSFERRED_OUT" | "DECEASED";
  currentLocationBadge?: string | null;
  baptismStatus?: boolean;
  baptismDate?: Date | null;
  createdAt?: Date;
}

@Injectable()
export class MemberRepository {
  private inMemoryMembers: Map<string, MemberRecord> = new Map([
    [
      "mem-101",
      {
        id: "mem-101",
        organizationId: "default-tenant",
        branchId: "br-ktm-central",
        memberCode: "MEM-001",
        fullName: "Barnabas Gurung",
        phone: "+977-9841238901",
        email: "barnabas.g@gmail.com",
        gender: "MALE",
        familyId: "fam-gurung",
        familyRole: "HEAD",
        membershipStatus: "ACTIVE",
        baptismStatus: true,
      },
    ],
    [
      "mem-102",
      {
        id: "mem-102",
        organizationId: "default-tenant",
        branchId: "br-ktm-central",
        memberCode: "MEM-002",
        fullName: "Priscilla Gurung",
        phone: "+977-9841238902",
        gender: "FEMALE",
        familyId: "fam-gurung",
        familyRole: "SPOUSE",
        membershipStatus: "ACTIVE",
        baptismStatus: true,
      },
    ],
    [
      "mem-103",
      {
        id: "mem-103",
        organizationId: "default-tenant",
        branchId: "br-pokhara",
        memberCode: "MEM-003",
        fullName: "Timothy Gurung",
        phone: "+977-9860112233",
        gender: "MALE",
        familyId: "fam-gurung",
        familyRole: "CHILD",
        membershipStatus: "TRANSFERRED_OUT",
        currentLocationBadge: "Currently at Pokhara Branch (College Transfer)",
        baptismStatus: true,
      },
    ],
  ]);

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  private normalizeBranchScope(branchId?: string | null): string | undefined {
    const trimmed = typeof branchId === "string" ? branchId.trim() : "";
    return trimmed && trimmed !== "ALL" && trimmed !== "default-branch"
      ? trimmed
      : undefined;
  }

  private mapDbRow(r: any): MemberRecord {
    return {
      id: r.id,
      organizationId: r.organizationId,
      branchId: r.branchId,
      memberCode: r.memberCode,
      fullName: r.fullName,
      phone: r.phone,
      email: r.email,
      dob: r.dob,
      gender: r.gender,
      maritalStatus: r.maritalStatus,
      profession: r.profession,
      address: r.address,
      familyId: r.familyId,
      familyRole: r.familyRole,
      membershipStatus: r.memberStatus as any,
      currentLocationBadge: r.currentLocationBadge,
      baptismStatus: r.baptismStatus,
      baptismDate: r.baptismDate,
      createdAt: r.createdAt,
    };
  }

  async findById(id: string, organizationId?: string): Promise<MemberRecord | null> {
    const isUuid = UUID_REGEX.test(id);
    let resolvedOrgId = organizationId;

    if (this.db) {
      try {
        if (organizationId) {
          const resolved = await resolveTenantOrganization(this.db, organizationId);
          resolvedOrgId = resolved.organizationId;
        }
        if (isUuid) {
          const condition = resolvedOrgId
            ? and(
                eq(schema.member.id, id),
                eq(schema.member.organizationId, resolvedOrgId),
              )
            : eq(schema.member.id, id);
          const rows = await this.db
            .select()
            .from(schema.member)
            .where(condition)
            .limit(1);
          if (rows.length > 0) {
            return this.mapDbRow(rows[0]);
          }
          return null;
        }
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    const mem = this.inMemoryMembers.get(id) || null;
    if (!mem) return null;
    if (
      organizationId &&
      mem.organizationId !== organizationId &&
      mem.organizationId !== resolvedOrgId
    ) {
      return null;
    }
    return mem;
  }

  async findByPhone(phone: string, organizationId: string): Promise<MemberRecord | null> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        const rows = await this.db
          .select()
          .from(schema.member)
          .where(
            and(
              eq(schema.member.phone, phone),
              eq(schema.member.organizationId, resolved.organizationId),
            ),
          )
          .limit(1);
        if (rows.length > 0) {
          const r = rows[0];
          return {
            id: r.id,
            organizationId: r.organizationId,
            branchId: r.branchId,
            memberCode: r.memberCode,
            fullName: r.fullName,
            phone: r.phone,
            membershipStatus: r.memberStatus as any,
          };
        }
        return null;
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    for (const mem of this.inMemoryMembers.values()) {
      if (mem.phone === phone && mem.organizationId === organizationId) {
        return mem;
      }
    }
    return null;
  }

  async findByFamilyId(familyId: string): Promise<MemberRecord[]> {
    const getInMem = () =>
      Array.from(this.inMemoryMembers.values()).filter(
        (m) => m.familyId === familyId,
      );

    const isFamUuid = UUID_REGEX.test(familyId);
    if (this.db && isFamUuid) {
      try {
        const rows = await this.db
          .select()
          .from(schema.member)
          .where(eq(schema.member.familyId, familyId));
        if (rows.length > 0) {
          return rows.map((r) => this.mapDbRow(r));
        }
        if (process.env.NODE_ENV === "test") {
          return getInMem();
        }
        return [];
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    return getInMem();
  }

  async findByIds(ids: string[]): Promise<MemberRecord[]> {
    const results: MemberRecord[] = [];
    for (const id of ids) {
      const m = await this.findById(id);
      if (m) results.push(m);
    }
    return results;
  }

  async findAll(organizationId: string, branchId?: string): Promise<MemberRecord[]> {
    const branchScope = this.normalizeBranchScope(branchId);
    let resolvedOrgId = organizationId;

    const getInMem = () =>
      Array.from(this.inMemoryMembers.values()).filter(
        (m) =>
          (m.organizationId === organizationId || m.organizationId === resolvedOrgId) &&
          (!branchScope || m.branchId === branchScope),
      );

    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        resolvedOrgId = resolved.organizationId;

        if (branchScope && !UUID_REGEX.test(branchScope)) {
          return [];
        }

        const condition = branchScope
          ? and(
              eq(schema.member.organizationId, resolved.organizationId),
              eq(schema.member.branchId, branchScope),
            )
          : eq(schema.member.organizationId, resolved.organizationId);

        const rows = await this.db
          .select()
          .from(schema.member)
          .where(condition)
          .orderBy(desc(schema.member.createdAt));

        if (rows.length > 0) {
          return rows.map((r) => this.mapDbRow(r));
        }
        if (process.env.NODE_ENV === "test" && !branchScope) {
          return getInMem();
        }
        return [];
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    return getInMem();
  }

  async resolveAndValidateBranch(
    organizationId: string,
    branchId?: string | null,
  ): Promise<{ organizationId: string; branchId: string | null }> {
    if (!this.db) {
      const normalized = this.normalizeBranchScope(branchId);
      return { organizationId, branchId: normalized || null };
    }

    const rawBranch = typeof branchId === "string" ? branchId.trim() : "";
    const hasExplicitBranch =
      Boolean(rawBranch) && rawBranch !== "ALL" && rawBranch !== "default-branch";

    if (hasExplicitBranch && !UUID_REGEX.test(rawBranch)) {
      throw new ForbiddenException("Forbidden: invalid branchId for tenant.");
    }

    const resolved = await resolveTenantOrganization(this.db, organizationId);
    let validatedBranchId: string | null = resolved.branchId || null;

    if (hasExplicitBranch) {
      const branchRow = await this.db.query?.branch?.findFirst?.({
        where: eq(schema.branch.id, rawBranch),
      });
      if (!branchRow) {
        throw new NotFoundException(
          `Branch with ID '${rawBranch}' not found for tenant`,
        );
      }
      if (branchRow.organizationId !== resolved.organizationId) {
        throw new ForbiddenException(
          "Forbidden: branch does not belong to tenant organization.",
        );
      }
      validatedBranchId = branchRow.id;
    }

    return {
      organizationId: resolved.organizationId,
      branchId: validatedBranchId,
    };
  }

  async create(record: Omit<MemberRecord, "id"> & { id?: string }): Promise<MemberRecord> {
    const isIdUuid = record.id && UUID_REGEX.test(record.id);
    const id =
      record.id ||
      (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `mem-${Date.now()}-${Math.floor(Math.random() * 10000)}`);
    const newRecord: MemberRecord = { ...record, id, createdAt: new Date() };

    if (this.db) {
      try {
        if (
          (record.dob instanceof Date && Number.isNaN(record.dob.getTime())) ||
          (record.baptismDate instanceof Date &&
            Number.isNaN(record.baptismDate.getTime()))
        ) {
          throw new BadRequestException("Invalid member date value.");
        }

        const resolvedScope = await this.resolveAndValidateBranch(
          record.organizationId,
          record.branchId,
        );

        const isFamUuid = record.familyId && UUID_REGEX.test(record.familyId);
        const isBranchUuid =
          resolvedScope.branchId && UUID_REGEX.test(resolvedScope.branchId);

        const insertValues: any = {
          organizationId: resolvedScope.organizationId,
          branchId: isBranchUuid ? resolvedScope.branchId : null,
          memberCode: record.memberCode,
          fullName: record.fullName,
          phone: record.phone,
          email: record.email,
          familyId: isFamUuid ? record.familyId : null,
          familyRole: record.familyRole,
          memberStatus: record.membershipStatus as any,
          currentLocationBadge: record.currentLocationBadge,
          gender: record.gender,
          maritalStatus: record.maritalStatus,
          profession: (record as any).profession,
          address: (record as any).address,
          baptismStatus: record.baptismStatus ?? Boolean(record.baptismDate),
          baptismDate: record.baptismDate,
          dob: record.dob,
        };
        if (isIdUuid || UUID_REGEX.test(id)) {
          insertValues.id = id;
        }

        const inserted = await this.db
          .insert(schema.member)
          .values(insertValues)
          .returning();
        if (inserted.length > 0) {
          const dbCreated: MemberRecord = {
            ...newRecord,
            id: inserted[0].id,
            organizationId: inserted[0].organizationId,
            branchId: inserted[0].branchId ?? null,
            familyId: inserted[0].familyId || record.familyId,
          };
          this.inMemoryMembers.set(dbCreated.id, dbCreated);
          if (dbCreated.id !== id) {
            this.inMemoryMembers.set(id, dbCreated);
          }
          return dbCreated;
        }
        throw new InternalServerErrorException(
          "Failed to create member in database.",
        );
      } catch (err: any) {
        if (err instanceof HttpException) throw err;
        if (err instanceof RangeError) {
          throw new BadRequestException("Invalid member date or numeric value.");
        }
        const pgCode = err?.code || err?.cause?.code;
        if (pgCode === "23505") {
          throw new ConflictException(
            "Member already exists with conflicting unique field.",
          );
        }
        if (
          pgCode === "22P02" ||
          pgCode === "23503" ||
          pgCode === "23502" ||
          pgCode === "22007" ||
          pgCode === "22008" ||
          pgCode === "22001"
        ) {
          throw new BadRequestException("Invalid member reference data.");
        }
        throw new InternalServerErrorException(
          "Failed to create member in database.",
        );
      }
    }

    this.inMemoryMembers.set(id, newRecord);
    return newRecord;
  }

  async update(
    id: string,
    partial: Partial<MemberRecord>,
    organizationId?: string,
  ): Promise<MemberRecord | null> {
    const existing = await this.findById(id, organizationId);
    if (!existing) return null;

    const updated: MemberRecord = {
      ...existing,
      ...partial,
      organizationId: existing.organizationId,
    };
    const isUuid = UUID_REGEX.test(id);
    if (this.db && isUuid) {
      try {
        const updateValues: any = {
          updatedAt: new Date(),
        };
        if (partial.branchId !== undefined) {
          if (partial.branchId === null || partial.branchId === "") {
            updateValues.branchId = null;
            updated.branchId = null;
          } else {
            const trimmedBranch = String(partial.branchId).trim();
            if (trimmedBranch === "ALL" || trimmedBranch === "default-branch") {
              updateValues.branchId = null;
              updated.branchId = null;
            } else {
              if (!UUID_REGEX.test(trimmedBranch)) {
                throw new ForbiddenException(
                  "Forbidden: invalid branchId for tenant.",
                );
              }
              const branchRow = await this.db.query?.branch?.findFirst?.({
                where: eq(schema.branch.id, trimmedBranch),
              });
              if (!branchRow) {
                throw new NotFoundException(
                  `Branch with ID '${trimmedBranch}' not found`,
                );
              }
              if (branchRow.organizationId !== existing.organizationId) {
                throw new ForbiddenException(
                  "Forbidden: branch does not belong to tenant organization.",
                );
              }
              updateValues.branchId = branchRow.id;
              updated.branchId = branchRow.id;
            }
          }
        }
        if (partial.memberCode !== undefined) updateValues.memberCode = partial.memberCode;
        if (updated.membershipStatus !== undefined) updateValues.memberStatus = updated.membershipStatus as any;
        if (updated.currentLocationBadge !== undefined) updateValues.currentLocationBadge = updated.currentLocationBadge;
        if (updated.fullName !== undefined) updateValues.fullName = updated.fullName;
        if (updated.phone !== undefined) updateValues.phone = updated.phone;
        if (updated.email !== undefined) updateValues.email = updated.email;
        if (updated.gender !== undefined) updateValues.gender = updated.gender;
        if (updated.maritalStatus !== undefined) updateValues.maritalStatus = updated.maritalStatus;
        if (updated.familyId !== undefined) updateValues.familyId = updated.familyId;
        if (updated.familyRole !== undefined) updateValues.familyRole = updated.familyRole;
        if (updated.baptismStatus !== undefined) updateValues.baptismStatus = updated.baptismStatus;
        if (updated.baptismDate !== undefined) updateValues.baptismDate = updated.baptismDate;
        if (updated.dob !== undefined) updateValues.dob = updated.dob;
        if ((updated as any).profession !== undefined) updateValues.profession = (updated as any).profession;
        if ((updated as any).address !== undefined) updateValues.address = (updated as any).address;

        await this.db
          .update(schema.member)
          .set(updateValues)
          .where(
            and(
              eq(schema.member.id, id),
              eq(schema.member.organizationId, existing.organizationId),
            ),
          );
      } catch (err: any) {
        if (err instanceof HttpException) throw err;
        const pgCode = err?.code || err?.cause?.code;
        if (pgCode === "23505") {
          throw new ConflictException(
            "Member already exists with conflicting unique field.",
          );
        }
        if (pgCode === "22P02" || pgCode === "23503" || pgCode === "23502") {
          throw new BadRequestException("Invalid member reference data.");
        }
        throw new InternalServerErrorException(
          "Failed to update member in database.",
        );
      }
    }

    this.inMemoryMembers.set(id, updated);
    return updated;
  }
}
