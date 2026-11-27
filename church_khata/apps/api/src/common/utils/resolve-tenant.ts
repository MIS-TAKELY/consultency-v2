import { DrizzleDb } from "../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { and, eq } from "drizzle-orm";
import { BadRequestException, NotFoundException } from "@nestjs/common";

export interface ResolvedTenant {
  organizationId: string;
  branchId?: string;
}

/**
 * Resolves a tenant slug (e.g. "sachin", "grace") or UUID to the organization UUID and primary branch UUID.
 * Hardened to prevent fallback leakage to the first or default organization in the database.
 */
export async function resolveTenantOrganization(
  db: DrizzleDb | undefined,
  tenantIdOrSlug: string,
  branchId?: string,
): Promise<ResolvedTenant> {
  if (!tenantIdOrSlug || typeof tenantIdOrSlug !== "string" || !tenantIdOrSlug.trim()) {
    if (db) {
      throw new BadRequestException("Tenant identifier or slug is required");
    }
    return { organizationId: tenantIdOrSlug, branchId };
  }

  const trimmedTenant = tenantIdOrSlug.trim();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmedTenant);

  // If no DB is provided (e.g. unit tests with in-memory fallback), pass through
  if (!db) {
    return { organizationId: trimmedTenant, branchId };
  }

  // 1. UUID Resolution
  if (isUuid) {
    const org = await db.query.organization.findFirst({
      where: eq(schema.organization.id, trimmedTenant),
    });

    if (!org) {
      throw new NotFoundException(`Tenant organization with ID '${trimmedTenant}' not found`);
    }

    let resolvedBranchId = branchId;
    const isBranchUuid =
      branchId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(branchId);

    if (isBranchUuid) {
      const branch = await db.query.branch.findFirst({
        where: and(
          eq(schema.branch.id, branchId),
          eq(schema.branch.organizationId, org.id),
        ),
      });
      if (!branch) {
        throw new NotFoundException(`Branch with ID '${branchId}' not found for tenant '${org.name || org.slug}'`);
      }
      resolvedBranchId = branch.id;
    } else {
      const branch = await db.query.branch.findFirst({
        where: eq(schema.branch.organizationId, org.id),
      });
      if (branch) resolvedBranchId = branch.id;
    }

    return { organizationId: org.id, branchId: resolvedBranchId };
  }

  // 2. Slug Resolution (Case-Insensitive)
  const lowerSlug = trimmedTenant.toLowerCase();
  let org = null;
  if (lowerSlug === "default-tenant") {
    org = await db.query.organization.findFirst({
      where: eq(schema.organization.slug, "sachin"),
    });
    if (!org) {
      throw new NotFoundException("Default tenant organization ('sachin') not found");
    }
  } else {
    org = await db.query.organization.findFirst({
      where: eq(schema.organization.slug, lowerSlug),
    });
    if (!org) {
      throw new NotFoundException(`Tenant organization with slug '${trimmedTenant}' not found`);
    }
  }

  // 3. Resolve primary or requested branch for matched organization
  let resolvedBranchId = branchId;
  const isBranchUuid =
    branchId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(branchId);

  if (isBranchUuid) {
    const branch = await db.query.branch.findFirst({
      where: and(
        eq(schema.branch.id, branchId),
        eq(schema.branch.organizationId, org.id),
      ),
    });
    if (!branch) {
      throw new NotFoundException(`Branch with ID '${branchId}' not found for tenant '${org.name || org.slug}'`);
    }
    resolvedBranchId = branch.id;
  } else {
    const branch = await db.query.branch.findFirst({
      where: eq(schema.branch.organizationId, org.id),
    });
    if (branch) resolvedBranchId = branch.id;
  }

  return { organizationId: org.id, branchId: resolvedBranchId };
}
