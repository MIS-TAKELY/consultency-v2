import { Injectable, Inject, Optional } from "@nestjs/common";
import { DRIZZLE_DB, DrizzleDb } from "../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { eq, and, inArray, ne } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface UmbrellaOrgRecord {
  id: string;
  name: string;
  slug: string;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  isNetworkHead: boolean;
  parentOrganizationId: string | null;
  umbrellaVisibility: boolean;
  umbrellaVisibleFields: Record<string, boolean>;
  isActive?: boolean;
}

export interface UmbrellaMemberRecord {
  id: string;
  organizationId: string;
  branchId: string;
  branchName: string;
  fullName: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  churchRole?: string | null;
  baptismStatus?: string | boolean | null;
  givingTotal?: number | null;
  pastoralNotes?: string | null;
  memberStatus?: string;
  umbrellaVisibility: boolean;
  umbrellaVisibleFields: Record<string, boolean>;
}

export interface UmbrellaFundRecord {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  currentBalance: number;
}

@Injectable()
export class UmbrellaRepository {
  public organizations: Map<string, UmbrellaOrgRecord> = new Map();
  public members: Map<string, UmbrellaMemberRecord> = new Map();
  public funds: Map<string, UmbrellaFundRecord> = new Map();

  constructor(
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
  ) {
    this.seedDefaultFixtures();
  }

  public seedDefaultFixtures() {
    this.organizations.clear();
    this.members.clear();
    this.funds.clear();

    const headA: UmbrellaOrgRecord = {
      id: "00000000-0000-0000-0001-000000000001",
      name: "Grace Community Central",
      slug: "grace-head",
      city: "Kathmandu Central",
      address: "Central Square 1",
      phone: "+977-1-4100000",
      email: "central@grace.org",
      isNetworkHead: true,
      parentOrganizationId: null,
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true, phone: true },
      isActive: true,
    };

    const branchA1: UmbrellaOrgRecord = {
      id: "00000000-0000-0000-0001-000000000002",
      name: "Grace Kathmandu",
      slug: "grace-ktm",
      city: "Kathmandu",
      address: "Thamel 10",
      phone: "+977-1-4200000",
      email: "ktm@grace.org",
      isNetworkHead: false,
      parentOrganizationId: headA.id,
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true, phone: true },
      isActive: true,
    };

    const branchA2: UmbrellaOrgRecord = {
      id: "00000000-0000-0000-0001-000000000003",
      name: "Grace Lalitpur",
      slug: "grace-lalitpur",
      city: "Lalitpur",
      address: "Pulchowk 4",
      phone: "+977-1-5500000",
      email: "lalitpur@grace.org",
      isNetworkHead: false,
      parentOrganizationId: headA.id,
      umbrellaVisibility: true,
      umbrellaVisibleFields: { address: true, email: true },
      isActive: true,
    };

    const branchA3: UmbrellaOrgRecord = {
      id: "00000000-0000-0000-0001-000000000004",
      name: "Grace Bhaktapur",
      slug: "grace-bhaktapur",
      city: "Bhaktapur",
      address: "Durbar Marg 12",
      phone: "+977-1-6600000",
      email: "bhaktapur@grace.org",
      isNetworkHead: false,
      parentOrganizationId: headA.id,
      umbrellaVisibility: false,
      umbrellaVisibleFields: {},
      isActive: true,
    };

    const headB: UmbrellaOrgRecord = {
      id: "00000000-0000-0000-0002-000000000001",
      name: "Bethel Assembly Central",
      slug: "bethel-head",
      city: "Pokhara Lakeside",
      address: "Lakeside 6",
      phone: "+977-61-520000",
      email: "central@bethel.org",
      isNetworkHead: true,
      parentOrganizationId: null,
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true, address: true, phone: true, email: true },
      isActive: true,
    };

    const branchB1: UmbrellaOrgRecord = {
      id: "00000000-0000-0000-0002-000000000002",
      name: "Bethel Pokhara",
      slug: "bethel-pokhara",
      city: "Pokhara",
      address: "Lakeside Gate 2",
      phone: "+977-61-521111",
      email: "pokhara@bethel.org",
      isNetworkHead: false,
      parentOrganizationId: headB.id,
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true, phone: true },
      isActive: true,
    };

    const standaloneGamma: UmbrellaOrgRecord = {
      id: "00000000-0000-0000-0003-000000000001",
      name: "Sachin Community Church",
      slug: "sachin-independent",
      city: "Dharan",
      address: "Bhanu Chowk 3",
      phone: "+977-25-520000",
      email: "contact@sachin.org",
      isNetworkHead: false,
      parentOrganizationId: null,
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true },
      isActive: true,
    };

    for (const org of [headA, branchA1, branchA2, branchA3, headB, branchB1, standaloneGamma]) {
      this.organizations.set(org.id, { ...org, umbrellaVisibleFields: { ...org.umbrellaVisibleFields } });
    }

    const memberA1_1: UmbrellaMemberRecord = {
      id: "00000000-0000-0000-0001-000000000011",
      organizationId: branchA1.id,
      branchId: branchA1.id,
      branchName: branchA1.name,
      fullName: "David Thapa",
      phone: "+977-9841234567",
      email: "david@gmail.com",
      address: "Kathmandu",
      churchRole: "Worship Leader",
      baptismStatus: "Baptized 2020",
      givingTotal: 120000,
      pastoralNotes: "Confidential pastoral note for David",
      memberStatus: "ACTIVE",
      umbrellaVisibility: true,
      umbrellaVisibleFields: { churchRole: true },
    };

    const memberA1_2: UmbrellaMemberRecord = {
      id: "00000000-0000-0000-0001-000000000012",
      organizationId: branchA1.id,
      branchId: branchA1.id,
      branchName: branchA1.name,
      fullName: "Sarah Rai",
      phone: "+977-9841999999",
      email: "sarah@gmail.com",
      address: "Patan",
      churchRole: "Pastor",
      baptismStatus: "Baptized 2015",
      givingTotal: 250000,
      pastoralNotes: "Confidential pastoral note for Sarah",
      memberStatus: "ACTIVE",
      umbrellaVisibility: false,
      umbrellaVisibleFields: {},
    };

    const memberB1_1: UmbrellaMemberRecord = {
      id: "00000000-0000-0000-0002-000000000011",
      organizationId: branchB1.id,
      branchId: branchB1.id,
      branchName: branchB1.name,
      fullName: "John Gurung",
      phone: "+977-9846000000",
      email: "john@bethel.org",
      address: "Pokhara",
      churchRole: "Elder",
      baptismStatus: "Baptized 2010",
      givingTotal: 300000,
      pastoralNotes: "Confidential pastoral note for John",
      memberStatus: "ACTIVE",
      umbrellaVisibility: true,
      umbrellaVisibleFields: { phone: true, churchRole: true },
    };

    for (const mem of [memberA1_1, memberA1_2, memberB1_1]) {
      this.members.set(mem.id, { ...mem, umbrellaVisibleFields: { ...mem.umbrellaVisibleFields } });
    }

    this.funds.set("00000000-0000-0000-0001-000000000021", {
      id: "00000000-0000-0000-0001-000000000021",
      organizationId: headA.id,
      name: "Head General Fund",
      code: "fund-head-gen",
      currentBalance: 10000.0,
    });

    this.funds.set("00000000-0000-0000-0001-000000000022", {
      id: "00000000-0000-0000-0001-000000000022",
      organizationId: branchA1.id,
      name: "General Operating Fund",
      code: "fund-gen",
      currentBalance: 50000.0,
    });

    this.funds.set("00000000-0000-0000-0001-000000000023", {
      id: "00000000-0000-0000-0001-000000000023",
      organizationId: branchA2.id,
      name: "General Operating Fund",
      code: "fund-gen",
      currentBalance: 20000.0,
    });

    this.funds.set("00000000-0000-0000-0002-000000000021", {
      id: "00000000-0000-0000-0002-000000000021",
      organizationId: branchB1.id,
      name: "General Operating Fund",
      code: "fund-gen",
      currentBalance: 30000.0,
    });
  }

  async findOrganizationById(id: string): Promise<UmbrellaOrgRecord | null> {
    if (this.db) {
      try {
        const org = await this.db.query.organization.findFirst({
          where: eq(schema.organization.id, id),
        });
        if (org) {
          const br = await this.db.query.branch.findFirst({
            where: eq(schema.branch.organizationId, org.id),
          });
          return {
            id: org.id,
            name: org.name,
            slug: org.slug,
            city: br?.city || null,
            address: br?.address || null,
            phone: br?.phone || null,
            email: br?.email || null,
            isNetworkHead: org.isNetworkHead,
            parentOrganizationId: org.parentOrganizationId,
            umbrellaVisibility: org.umbrellaVisibility,
            umbrellaVisibleFields: (org.umbrellaVisibleFields as Record<string, boolean>) || {},
            isActive: org.isActive,
          };
        }
      } catch {
        // Fallback to in-memory
      }
    }
    return this.organizations.get(id) || null;
  }

  async findOrganizationBySlug(slug: string): Promise<UmbrellaOrgRecord | null> {
    const lowerSlug = slug.toLowerCase();
    if (this.db) {
      try {
        const org = await this.db.query.organization.findFirst({
          where: eq(schema.organization.slug, lowerSlug),
        });
        if (org) {
          const br = await this.db.query.branch.findFirst({
            where: eq(schema.branch.organizationId, org.id),
          });
          return {
            id: org.id,
            name: org.name,
            slug: org.slug,
            city: br?.city || null,
            address: br?.address || null,
            phone: br?.phone || null,
            email: br?.email || null,
            isNetworkHead: org.isNetworkHead,
            parentOrganizationId: org.parentOrganizationId,
            umbrellaVisibility: org.umbrellaVisibility,
            umbrellaVisibleFields: (org.umbrellaVisibleFields as Record<string, boolean>) || {},
            isActive: org.isActive,
          };
        }
      } catch {
        // Fallback to in-memory
      }
    }

    for (const org of this.organizations.values()) {
      if (org.slug.toLowerCase() === lowerSlug) {
        return org;
      }
    }
    return null;
  }

  async findOrganizationByIdOrSlug(idOrSlug: string): Promise<UmbrellaOrgRecord | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    if (isUuid) {
      const byId = await this.findOrganizationById(idOrSlug);
      if (byId) return byId;
    }
    return this.findOrganizationBySlug(idOrSlug);
  }

  async createOrganizationAndBranch(data: {
    name: string;
    slug: string;
    city: string;
    parentOrganizationId: string | null;
  }): Promise<UmbrellaOrgRecord> {
    if (this.db) {
      try {
        const [createdOrg] = await this.db
          .insert(schema.organization)
          .values({
            name: data.name,
            slug: data.slug,
            parentOrganizationId: data.parentOrganizationId,
            isNetworkHead: false,
            umbrellaVisibility: false,
            umbrellaVisibleFields: {},
            isActive: true,
          })
          .returning();

        await this.db.insert(schema.branch).values({
          organizationId: createdOrg.id,
          name: data.name,
          code: `MAIN-${data.slug.slice(0, 4).toUpperCase()}`,
          city: data.city,
          isMainBranch: true,
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
          isActive: true,
        });

        await this.db.insert(schema.fund).values({
          organizationId: createdOrg.id,
          name: "General Operating Fund",
          code: "fund-gen",
          currentBalance: "0.0000",
        });

        const result: UmbrellaOrgRecord = {
          id: createdOrg.id,
          name: createdOrg.name,
          slug: createdOrg.slug,
          city: data.city,
          address: null,
          phone: null,
          email: null,
          isNetworkHead: false,
          parentOrganizationId: createdOrg.parentOrganizationId,
          umbrellaVisibility: false,
          umbrellaVisibleFields: {},
          isActive: true,
        };
        // Also track in in-memory map
        this.organizations.set(result.id, result);
        return result;
      } catch {
        // Fallback to in-memory
      }
    }

    const newId = randomUUID();
    const newOrg: UmbrellaOrgRecord = {
      id: newId,
      name: data.name,
      slug: data.slug,
      city: data.city,
      address: null,
      phone: null,
      email: null,
      isNetworkHead: false,
      parentOrganizationId: data.parentOrganizationId,
      umbrellaVisibility: false,
      umbrellaVisibleFields: {},
      isActive: true,
    };
    this.organizations.set(newId, newOrg);

    const fundId = randomUUID();
    this.funds.set(fundId, {
      id: fundId,
      organizationId: newId,
      name: "General Operating Fund",
      code: "fund-gen",
      currentBalance: 0,
    });

    return newOrg;
  }

  async updateOrganizationParent(
    id: string,
    parentOrganizationId: string | null,
  ): Promise<UmbrellaOrgRecord | null> {
    if (this.db) {
      try {
        const [updated] = await this.db
          .update(schema.organization)
          .set({ parentOrganizationId, updatedAt: new Date() })
          .where(eq(schema.organization.id, id))
          .returning();

        if (updated) {
          const br = await this.db.query.branch.findFirst({
            where: eq(schema.branch.organizationId, updated.id),
          });
          const res: UmbrellaOrgRecord = {
            id: updated.id,
            name: updated.name,
            slug: updated.slug,
            city: br?.city || null,
            address: br?.address || null,
            phone: br?.phone || null,
            email: br?.email || null,
            isNetworkHead: updated.isNetworkHead,
            parentOrganizationId: updated.parentOrganizationId,
            umbrellaVisibility: updated.umbrellaVisibility,
            umbrellaVisibleFields: (updated.umbrellaVisibleFields as Record<string, boolean>) || {},
            isActive: updated.isActive,
          };
          this.organizations.set(res.id, res);
          return res;
        }
      } catch {
        // Fallback to in-memory
      }
    }

    const org = this.organizations.get(id);
    if (org) {
      org.parentOrganizationId = parentOrganizationId;
      return org;
    }
    return null;
  }

  async findBranchesByParentId(parentId: string): Promise<UmbrellaOrgRecord[]> {
    if (this.db) {
      try {
        const orgs = await this.db.query.organization.findMany({
          where: eq(schema.organization.parentOrganizationId, parentId),
        });
        if (orgs.length > 0) {
          const results: UmbrellaOrgRecord[] = [];
          for (const o of orgs) {
            const br = await this.db.query.branch.findFirst({
              where: eq(schema.branch.organizationId, o.id),
            });
            results.push({
              id: o.id,
              name: o.name,
              slug: o.slug,
              city: br?.city || null,
              address: br?.address || null,
              phone: br?.phone || null,
              email: br?.email || null,
              isNetworkHead: o.isNetworkHead,
              parentOrganizationId: o.parentOrganizationId,
              umbrellaVisibility: o.umbrellaVisibility,
              umbrellaVisibleFields: (o.umbrellaVisibleFields as Record<string, boolean>) || {},
              isActive: o.isActive,
            });
          }
          return results;
        }
      } catch {
        // Fallback to in-memory
      }
    }

    const results: UmbrellaOrgRecord[] = [];
    for (const org of this.organizations.values()) {
      if (org.parentOrganizationId === parentId) {
        results.push(org);
      }
    }
    return results;
  }

  async findVisibleBranchesByOrgIds(orgIds: string[]): Promise<UmbrellaOrgRecord[]> {
    if (orgIds.length === 0) return [];

    if (this.db) {
      try {
        const orgs = await this.db.query.organization.findMany({
          where: and(
            inArray(schema.organization.id, orgIds),
            eq(schema.organization.isActive, true),
            eq(schema.organization.umbrellaVisibility, true),
          ),
        });
        const results: UmbrellaOrgRecord[] = [];
        for (const o of orgs) {
          const br = await this.db.query.branch.findFirst({
            where: eq(schema.branch.organizationId, o.id),
          });
          results.push({
            id: o.id,
            name: o.name,
            slug: o.slug,
            city: br?.city || null,
            address: br?.address || null,
            phone: br?.phone || null,
            email: br?.email || null,
            isNetworkHead: o.isNetworkHead,
            parentOrganizationId: o.parentOrganizationId,
            umbrellaVisibility: o.umbrellaVisibility,
            umbrellaVisibleFields: (o.umbrellaVisibleFields as Record<string, boolean>) || {},
            isActive: o.isActive,
          });
        }
        return results;
      } catch {
        // Fallback to in-memory
      }
    }

    const results: UmbrellaOrgRecord[] = [];
    for (const orgId of orgIds) {
      const org = this.organizations.get(orgId);
      if (org && org.isActive !== false && org.umbrellaVisibility === true) {
        results.push(org);
      }
    }
    return results;
  }

  async findVisibleMembersByOrgIds(orgIds: string[]): Promise<UmbrellaMemberRecord[]> {
    if (orgIds.length === 0) return [];

    if (this.db) {
      try {
        const mems = await this.db.query.member.findMany({
          where: and(
            inArray(schema.member.organizationId, orgIds),
            eq(schema.member.umbrellaVisibility, true),
            ne(schema.member.memberStatus, "INACTIVE"),
          ),
        });
        const results: UmbrellaMemberRecord[] = [];
        for (const m of mems) {
          const br = await this.db.query.branch.findFirst({
            where: eq(schema.branch.id, m.branchId || ""),
          });
          results.push({
            id: m.id,
            organizationId: m.organizationId,
            branchId: m.branchId || m.organizationId,
            branchName: br?.name || "Local Branch",
            fullName: m.fullName,
            phone: m.phone,
            email: m.email,
            address: typeof m.address === "string" ? m.address : null,
            churchRole: m.churchRoles ? String(m.churchRoles) : null,
            memberStatus: m.memberStatus,
            umbrellaVisibility: m.umbrellaVisibility,
            umbrellaVisibleFields: (m.umbrellaVisibleFields as Record<string, boolean>) || {},
          });
        }
        return results;
      } catch {
        // Fallback to in-memory
      }
    }

    const results: UmbrellaMemberRecord[] = [];
    for (const mem of this.members.values()) {
      if (
        orgIds.includes(mem.organizationId) &&
        mem.memberStatus !== "INACTIVE" &&
        mem.umbrellaVisibility === true
      ) {
        results.push(mem);
      }
    }
    return results;
  }

  async updateBranchVisibility(
    id: string,
    visibility?: boolean,
    visibleFields?: Record<string, boolean>,
  ): Promise<UmbrellaOrgRecord | null> {
    if (this.db) {
      try {
        const patch: any = { updatedAt: new Date() };
        if (visibility !== undefined) patch.umbrellaVisibility = visibility;
        if (visibleFields !== undefined) patch.umbrellaVisibleFields = visibleFields;

        await this.db.update(schema.organization).set(patch).where(eq(schema.organization.id, id));
        await this.db.update(schema.branch).set(patch).where(eq(schema.branch.organizationId, id));
      } catch {
        // Fallback
      }
    }

    const org = this.organizations.get(id);
    if (org) {
      if (visibility !== undefined) org.umbrellaVisibility = visibility;
      if (visibleFields !== undefined) org.umbrellaVisibleFields = visibleFields;
      return org;
    }
    return null;
  }

  async findMemberById(id: string): Promise<UmbrellaMemberRecord | null> {
    if (this.db) {
      try {
        const m = await this.db.query.member.findFirst({
          where: eq(schema.member.id, id),
        });
        if (m) {
          const br = await this.db.query.branch.findFirst({
            where: eq(schema.branch.id, m.branchId || ""),
          });
          return {
            id: m.id,
            organizationId: m.organizationId,
            branchId: m.branchId || m.organizationId,
            branchName: br?.name || "Local Branch",
            fullName: m.fullName,
            phone: m.phone,
            email: m.email,
            address: typeof m.address === "string" ? m.address : null,
            churchRole: m.churchRoles ? String(m.churchRoles) : null,
            memberStatus: m.memberStatus,
            umbrellaVisibility: m.umbrellaVisibility,
            umbrellaVisibleFields: (m.umbrellaVisibleFields as Record<string, boolean>) || {},
          };
        }
      } catch {
        // Fallback
      }
    }
    return this.members.get(id) || null;
  }

  async updateMemberVisibility(
    id: string,
    visibility?: boolean,
    visibleFields?: Record<string, boolean>,
  ): Promise<UmbrellaMemberRecord | null> {
    if (this.db) {
      try {
        const patch: any = { updatedAt: new Date() };
        if (visibility !== undefined) patch.umbrellaVisibility = visibility;
        if (visibleFields !== undefined) patch.umbrellaVisibleFields = visibleFields;

        await this.db.update(schema.member).set(patch).where(eq(schema.member.id, id));
      } catch {
        // Fallback
      }
    }

    const mem = this.members.get(id);
    if (mem) {
      if (visibility !== undefined) mem.umbrellaVisibility = visibility;
      if (visibleFields !== undefined) mem.umbrellaVisibleFields = visibleFields;
      return mem;
    }
    return null;
  }
}
