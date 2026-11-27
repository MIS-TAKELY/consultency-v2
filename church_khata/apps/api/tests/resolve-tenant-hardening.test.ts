import { describe, expect, test } from "bun:test";
import { resolveTenantOrganization } from "../src/common/utils/resolve-tenant";
import { BadRequestException, NotFoundException } from "@nestjs/common";

describe("Tenant Resolution Hardening Suite", () => {
  const orgA = {
    id: "11111111-1111-1111-1111-111111111111",
    slug: "grace",
    name: "Grace Central",
  };
  const orgB = {
    id: "22222222-2222-2222-2222-222222222222",
    slug: "sachin",
    name: "Sachin Community Church",
  };
  const branchA = {
    id: "aaaa1111-1111-1111-1111-111111111111",
    organizationId: orgA.id,
    name: "Kathmandu Central",
  };
  const branchB = {
    id: "bbbb2222-2222-2222-2222-222222222222",
    organizationId: orgB.id,
    name: "Sachin Main Branch",
  };

  function createMockDb(customHandler?: {
    findOrg?: (options: any) => Promise<any>;
    findBranch?: (options: any) => Promise<any>;
  }) {
    return {
      query: {
        organization: {
          findFirst: customHandler?.findOrg || (async (options: any) => {
            if (!options?.where) {
              // Unconstrained call would return orgA if someone tried findFirst() without where
              return orgA;
            }
            return null;
          }),
        },
        branch: {
          findFirst: customHandler?.findBranch || (async (options: any) => {
            return branchA;
          }),
        },
      },
    } as any;
  }

  test("resolves existing tenant slug without fallback", async () => {
    const mockDb = createMockDb({
      findOrg: async (options: any) => {
        expect(options?.where).toBeDefined();
        return orgA;
      },
      findBranch: async () => branchA,
    });

    const res = await resolveTenantOrganization(mockDb, "grace");
    expect(res.organizationId).toBe(orgA.id);
    expect(res.branchId).toBe(branchA.id);
  });

  test("resolves slug case-insensitively (e.g. 'GrAcE' -> 'grace')", async () => {
    let queriedSlug: string | null = null;
    const mockDb = createMockDb({
      findOrg: async (options: any) => {
        expect(options?.where).toBeDefined();
        return orgA;
      },
      findBranch: async () => branchA,
    });

    const res = await resolveTenantOrganization(mockDb, "GrAcE");
    expect(res.organizationId).toBe(orgA.id);
  });

  test("throws NotFoundException when slug does not exist and NEVER falls back to first org", async () => {
    let unconstrainedCalled = false;
    const mockDb = createMockDb({
      findOrg: async (options: any) => {
        if (!options?.where) {
          unconstrainedCalled = true;
          return orgA; // Blind fallback must never be triggered
        }
        return null; // Slug not found
      },
    });

    await expect(
      resolveTenantOrganization(mockDb, "non-existent-church")
    ).rejects.toThrow(NotFoundException);

    expect(unconstrainedCalled).toBe(false);
  });

  test("throws NotFoundException when UUID does not exist in schema.organization", async () => {
    const mockDb = createMockDb({
      findOrg: async (options: any) => {
        expect(options?.where).toBeDefined();
        return null; // UUID not found
      },
    });

    await expect(
      resolveTenantOrganization(mockDb, "99999999-9999-9999-9999-999999999999")
    ).rejects.toThrow(NotFoundException);
  });

  test("resolves valid UUID and scopes branch to organization", async () => {
    const mockDb = createMockDb({
      findOrg: async (options: any) => {
        expect(options?.where).toBeDefined();
        return orgA;
      },
      findBranch: async (options: any) => {
        expect(options?.where).toBeDefined();
        return branchA;
      },
    });

    const res = await resolveTenantOrganization(
      mockDb,
      orgA.id,
      branchA.id
    );
    expect(res.organizationId).toBe(orgA.id);
    expect(res.branchId).toBe(branchA.id);
  });

  test("resolves default-tenant to slug 'sachin' and throws if 'sachin' is missing", async () => {
    // 1. When 'sachin' exists
    const mockDbWithSachin = createMockDb({
      findOrg: async (options: any) => {
        expect(options?.where).toBeDefined();
        return orgB;
      },
      findBranch: async () => branchB,
    });
    const res = await resolveTenantOrganization(mockDbWithSachin, "default-tenant");
    expect(res.organizationId).toBe(orgB.id);

    // 2. When 'sachin' does not exist
    const mockDbWithoutSachin = createMockDb({
      findOrg: async (options: any) => null,
    });
    await expect(
      resolveTenantOrganization(mockDbWithoutSachin, "default-tenant")
    ).rejects.toThrow(NotFoundException);
  });

  test("resolves default-tenant case-insensitively ('DEFAULT-TENANT', 'Default-Tenant') to 'sachin'", async () => {
    const mockDbWithSachin = createMockDb({
      findOrg: async (options: any) => {
        expect(options?.where).toBeDefined();
        return orgB;
      },
      findBranch: async () => branchB,
    });

    const resUpper = await resolveTenantOrganization(mockDbWithSachin, "DEFAULT-TENANT");
    expect(resUpper.organizationId).toBe(orgB.id);

    const resMixed = await resolveTenantOrganization(mockDbWithSachin, "Default-Tenant");
    expect(resMixed.organizationId).toBe(orgB.id);

    const resPadded = await resolveTenantOrganization(mockDbWithSachin, "  DEFAULT-TENANT  ");
    expect(resPadded.organizationId).toBe(orgB.id);
  });

  test("rejects invalid or foreign branch UUID in slug resolution with NotFoundException", async () => {
    const foreignBranchId = "99999999-9999-9999-9999-999999999999";
    const mockDb = createMockDb({
      findOrg: async () => orgA,
      findBranch: async () => null, // Branch not found in this organization
    });

    await expect(
      resolveTenantOrganization(mockDb, "grace", foreignBranchId)
    ).rejects.toThrow(NotFoundException);

    try {
      await resolveTenantOrganization(mockDb, "grace", foreignBranchId);
    } catch (err: any) {
      expect(err.message).toContain(`Branch with ID '${foreignBranchId}' not found for tenant 'Grace Central'`);
    }
  });

  test("rejects invalid or foreign branch UUID in UUID resolution with NotFoundException", async () => {
    const foreignBranchId = "99999999-9999-9999-9999-999999999999";
    const mockDb = createMockDb({
      findOrg: async () => orgA,
      findBranch: async () => null, // Branch not found in this organization
    });

    await expect(
      resolveTenantOrganization(mockDb, orgA.id, foreignBranchId)
    ).rejects.toThrow(NotFoundException);

    try {
      await resolveTenantOrganization(mockDb, orgA.id, foreignBranchId);
    } catch (err: any) {
      expect(err.message).toContain(`Branch with ID '${foreignBranchId}' not found for tenant 'Grace Central'`);
    }
  });

  test("throws BadRequestException for empty or whitespace tenant identifier when DB is present", async () => {
    const mockDb = createMockDb();
    await expect(resolveTenantOrganization(mockDb, "")).rejects.toThrow(BadRequestException);
    await expect(resolveTenantOrganization(mockDb, "   ")).rejects.toThrow(BadRequestException);
    await expect(resolveTenantOrganization(mockDb, null as any)).rejects.toThrow(BadRequestException);
  });

  test("passes through tenant identifier when DB is undefined (offline unit test compatibility)", async () => {
    const res = await resolveTenantOrganization(undefined, "any-tenant-slug", "any-branch-id");
    expect(res.organizationId).toBe("any-tenant-slug");
    expect(res.branchId).toBe("any-branch-id");

    const resEmpty = await resolveTenantOrganization(undefined, "");
    expect(resEmpty.organizationId).toBe("");
  });
});
