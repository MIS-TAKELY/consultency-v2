import {
  Injectable,
  Inject,
  Optional,
  HttpException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, and } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface FamilyRecord {
  id: string;
  organizationId: string;
  name: string;
  address?: any;
  notes?: string | null;
}

@Injectable()
export class FamilyRepository {
  private inMemoryFamilies: Map<string, FamilyRecord> = new Map([
    [
      "fam-gurung",
      {
        id: "fam-gurung",
        organizationId: "default-tenant",
        name: "Gurung Family",
        notes: "Central Hall family",
      },
    ],
  ]);

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async findById(id: string): Promise<FamilyRecord | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (this.db && isUuid) {
      try {
        const rows = await this.db
          .select()
          .from(schema.family)
          .where(eq(schema.family.id, id))
          .limit(1);
        if (rows.length > 0) {
          return rows[0];
        }
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }
    return this.inMemoryFamilies.get(id) || null;
  }

  async findAll(organizationId: string): Promise<FamilyRecord[]> {
    let resolvedOrgId = organizationId;

    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        resolvedOrgId = resolved.organizationId;
        const dbRows = await this.db
          .select()
          .from(schema.family)
          .where(eq(schema.family.organizationId, resolved.organizationId));
        return dbRows;
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    return Array.from(this.inMemoryFamilies.values()).filter(
      (f) => f.organizationId === organizationId || f.organizationId === resolvedOrgId,
    );
  }

  async findByName(name: string, organizationId: string): Promise<FamilyRecord | null> {
    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        const rows = await this.db
          .select()
          .from(schema.family)
          .where(eq(schema.family.organizationId, resolved.organizationId));
        const found = rows.find((r) => r.name.toLowerCase() === name.toLowerCase());
        return found || null;
      } catch (err) {
        if (err instanceof HttpException) throw err;
        throw new InternalServerErrorException(
          "Failed to query family by name from database.",
        );
      }
    }
    const match = Array.from(this.inMemoryFamilies.values()).find(
      (f) =>
        f.organizationId === organizationId &&
        f.name.toLowerCase() === name.toLowerCase(),
    );
    return match || null;
  }

  async update(id: string, updates: Partial<FamilyRecord>): Promise<FamilyRecord | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated: FamilyRecord = {
      ...existing,
      ...updates,
    };

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (this.db && isUuid) {
      try {
        await this.db
          .update(schema.family)
          .set({
            name: updated.name,
            address: updated.address,
            notes: updated.notes,
            updatedAt: new Date(),
          })
          .where(eq(schema.family.id, id));
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    this.inMemoryFamilies.set(id, updated);
    return updated;
  }

  async create(record: FamilyRecord): Promise<FamilyRecord> {
    const isIdUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(record.id);

    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, record.organizationId);
        const insertValues: any = {
          organizationId: resolved.organizationId,
          name: record.name,
          address: record.address,
          notes: record.notes,
        };
        if (isIdUuid) {
          insertValues.id = record.id;
        }
        const inserted = await this.db.insert(schema.family).values(insertValues).returning();
        if (inserted.length > 0) {
          const dbCreated: FamilyRecord = {
            id: inserted[0].id,
            organizationId: inserted[0].organizationId || resolved.organizationId,
            name: inserted[0].name,
            address: inserted[0].address,
            notes: inserted[0].notes,
          };
          this.inMemoryFamilies.set(dbCreated.id, dbCreated);
          if (dbCreated.id !== record.id) {
            this.inMemoryFamilies.set(record.id, dbCreated);
          }
          return dbCreated;
        }
        throw new InternalServerErrorException(
          "Failed to create family in database.",
        );
      } catch (err: any) {
        if (err instanceof HttpException) throw err;
        const pgCode = err?.code || err?.cause?.code;
        if (pgCode === "23505") {
          throw new ConflictException(
            "Family already exists in this organization.",
          );
        }
        if (pgCode === "22P02" || pgCode === "23503" || pgCode === "23502") {
          throw new BadRequestException("Invalid family reference data.");
        }
        throw new InternalServerErrorException(
          "Failed to create family in database.",
        );
      }
    }
    this.inMemoryFamilies.set(record.id, record);
    return record;
  }

  async delete(id: string, organizationId?: string): Promise<boolean> {
    let dbDeleted = false;
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      );
    if (
      this.db &&
      isUuid &&
      typeof (this.db as any).delete === "function"
    ) {
      try {
        let condition: any = eq(schema.family.id, id);
        if (organizationId) {
          const resolved = await resolveTenantOrganization(
            this.db,
            organizationId,
          );
          condition = and(
            eq(schema.family.id, id),
            eq(schema.family.organizationId, resolved.organizationId),
          );
        }
        const deleted = await this.db
          .delete(schema.family)
          .where(condition)
          .returning();
        dbDeleted = deleted.length > 0;
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }
    const inMemDeleted = this.inMemoryFamilies.delete(id);
    return dbDeleted || inMemDeleted;
  }
}
