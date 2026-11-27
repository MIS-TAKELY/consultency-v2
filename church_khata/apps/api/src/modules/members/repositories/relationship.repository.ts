import { Injectable, Inject, Optional, HttpException } from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, or } from "drizzle-orm";
import { resolveTenantOrganization } from "../../../common/utils/resolve-tenant";

export interface RelationshipRecord {
  id: string;
  organizationId: string;
  memberId: string;
  relatedMemberId: string;
  type: "PARENT" | "SPOUSE" | "SIBLING";
  nature?: "BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN";
  notes?: string;
}

@Injectable()
export class RelationshipRepository {
  private inMemoryEdges: RelationshipRecord[] = [
    {
      id: "rel-1",
      organizationId: "default-tenant",
      memberId: "mem-101",
      relatedMemberId: "mem-102",
      type: "SPOUSE",
    },
    {
      id: "rel-2",
      organizationId: "default-tenant",
      memberId: "mem-101",
      relatedMemberId: "mem-103",
      type: "PARENT",
    },
    {
      id: "rel-3",
      organizationId: "default-tenant",
      memberId: "mem-102",
      relatedMemberId: "mem-103",
      type: "PARENT",
    },
  ];

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {}

  async findByMemberId(memberId: string): Promise<RelationshipRecord[]> {
    let dbEdges: RelationshipRecord[] = [];
    const isMemUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(memberId);
    if (this.db && isMemUuid) {
      try {
        const rows = await this.db
          .select()
          .from(schema.memberRelationship)
          .where(
            or(
              eq(schema.memberRelationship.memberId, memberId),
              eq(schema.memberRelationship.relatedMemberId, memberId),
            ),
          );
        dbEdges = rows.map((r) => ({
          id: r.id,
          organizationId: r.organizationId,
          memberId: r.memberId,
          relatedMemberId: r.relatedMemberId,
          type: r.type,
          nature: r.nature,
          notes: r.notes || undefined,
        }));
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    const inMem = this.inMemoryEdges.filter(
      (e) => e.memberId === memberId || e.relatedMemberId === memberId,
    );

    if (dbEdges.length === 0) {
      return inMem;
    }

    const existingIds = new Set(dbEdges.map((e) => e.id));
    const extra = inMem.filter((e) => !existingIds.has(e.id));
    return [...dbEdges, ...extra];
  }

  async findById(id: string): Promise<RelationshipRecord | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (this.db && isUuid) {
      try {
        const rows = await this.db
          .select()
          .from(schema.memberRelationship)
          .where(eq(schema.memberRelationship.id, id))
          .limit(1);
        if (rows.length > 0) {
          const r = rows[0];
          return {
            id: r.id,
            organizationId: r.organizationId,
            memberId: r.memberId,
            relatedMemberId: r.relatedMemberId,
            type: r.type,
            nature: r.nature,
            notes: r.notes || undefined,
          };
        }
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }
    return this.inMemoryEdges.find((e) => e.id === id) || null;
  }

  async findInOrganization(organizationId: string): Promise<RelationshipRecord[]> {
    let dbEdges: RelationshipRecord[] = [];
    let resolvedOrgId = organizationId;

    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, organizationId);
        resolvedOrgId = resolved.organizationId;
        const rows = await this.db
          .select()
          .from(schema.memberRelationship)
          .where(eq(schema.memberRelationship.organizationId, resolved.organizationId));
        dbEdges = rows.map((r) => ({
          id: r.id,
          organizationId: r.organizationId,
          memberId: r.memberId,
          relatedMemberId: r.relatedMemberId,
          type: r.type,
          nature: r.nature,
          notes: r.notes || undefined,
        }));
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    const inMem = this.inMemoryEdges.filter(
      (e) => e.organizationId === organizationId || e.organizationId === resolvedOrgId,
    );

    if (dbEdges.length === 0) {
      return inMem;
    }

    const existingIds = new Set(dbEdges.map((e) => e.id));
    const extra = inMem.filter((e) => !existingIds.has(e.id));
    return [...dbEdges, ...extra];
  }

  async wouldCreateParentCycle(
    organizationId: string,
    newParentId: string,
    newChildId: string,
  ): Promise<boolean> {
    const visited = new Set<string>();
    let frontier = [newParentId];

    while (frontier.length > 0) {
      if (frontier.includes(newChildId)) return true;
      for (const id of frontier) visited.add(id);

      const allEdges = await this.findInOrganization(organizationId);
      const parentEdges = allEdges.filter(
        (e) => e.type === "PARENT" && frontier.includes(e.relatedMemberId),
      );

      frontier = parentEdges
        .map((e) => e.memberId)
        .filter((pid) => !visited.has(pid));
    }

    return false;
  }

  async update(
    id: string,
    updates: Partial<RelationshipRecord>,
  ): Promise<RelationshipRecord | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const updated: RelationshipRecord = {
      ...existing,
      ...updates,
    };

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (this.db && isUuid) {
      try {
        await this.db
          .update(schema.memberRelationship)
          .set({
            memberId: updated.memberId,
            relatedMemberId: updated.relatedMemberId,
            type: updated.type,
            nature: updated.nature,
            notes: updated.notes,
          })
          .where(eq(schema.memberRelationship.id, id));
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    const index = this.inMemoryEdges.findIndex((e) => e.id === id);
    if (index >= 0) {
      this.inMemoryEdges[index] = updated;
    } else {
      this.inMemoryEdges.push(updated);
    }
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    let dbDeleted = false;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (this.db && isUuid) {
      try {
        const res = await this.db
          .delete(schema.memberRelationship)
          .where(eq(schema.memberRelationship.id, id))
          .returning();
        dbDeleted = res.length > 0;
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }

    const prevLength = this.inMemoryEdges.length;
    this.inMemoryEdges = this.inMemoryEdges.filter((e) => e.id !== id);
    const inMemDeleted = this.inMemoryEdges.length < prevLength;
    return dbDeleted || inMemDeleted;
  }

  async create(record: RelationshipRecord): Promise<RelationshipRecord> {
    const isIdUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(record.id);
    const idToUse = isIdUuid
      ? record.id
      : typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : undefined;

    let createdRecord: RelationshipRecord = {
      ...record,
      id: idToUse || record.id,
    };

    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(this.db, record.organizationId);
        const isMemUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(record.memberId);
        const isRelUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(record.relatedMemberId);

        if (isMemUuid && isRelUuid) {
          const insertVals: any = {
            organizationId: resolved.organizationId,
            memberId: record.memberId,
            relatedMemberId: record.relatedMemberId,
            type: record.type,
            nature: record.nature || "BIOLOGICAL",
            notes: record.notes,
          };
          if (idToUse) {
            insertVals.id = idToUse;
          }
          const inserted = await this.db
            .insert(schema.memberRelationship)
            .values(insertVals)
            .onConflictDoNothing()
            .returning();
          if (inserted.length > 0) {
            createdRecord = {
              id: inserted[0].id,
              organizationId: record.organizationId,
              memberId: inserted[0].memberId,
              relatedMemberId: inserted[0].relatedMemberId,
              type: inserted[0].type,
              nature: inserted[0].nature,
              notes: inserted[0].notes || undefined,
            };
          }
        }
      } catch (err) {
        if (err instanceof HttpException) throw err;
      }
    }
    this.inMemoryEdges.push(createdRecord);
    return createdRecord;
  }
}
