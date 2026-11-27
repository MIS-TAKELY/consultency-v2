import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { UmbrellaRepository, UmbrellaOrgRecord } from "./umbrella.repository";
import {
  RegisterSubBranchDto,
  UpdateBranchVisibilityDto,
  UpdateMemberVisibilityDto,
  UmbrellaDirectoryResponseDto,
  UmbrellaBranchEntryDto,
  UmbrellaMemberEntryDto,
} from "./dto";

@Injectable()
export class UmbrellaService {
  constructor(private readonly repository: UmbrellaRepository) {}

  public async validateTenantContext(
    tenantIdOrSlug: string,
    headers?: Record<string, any>,
  ): Promise<UmbrellaOrgRecord> {
    if (!tenantIdOrSlug || typeof tenantIdOrSlug !== "string") {
      throw new BadRequestException("Tenant context required: missing x-tenant-id header");
    }

    const trimmed = tenantIdOrSlug.trim();
    if (
      !trimmed ||
      trimmed.includes("'") ||
      trimmed.includes("=") ||
      trimmed.includes("--") ||
      trimmed.includes(";") ||
      trimmed.includes("\t") ||
      trimmed.includes("\n") ||
      trimmed === "00000000-0000-0000-0000-000000000000"
    ) {
      throw new BadRequestException("Invalid tenant context identifier");
    }

    // Check spoofed session/authorization exfiltration (Adversarial Vector 1)
    const sessionTenant = headers?.["x-session-tenant"] || headers?.["x-user-tenant"];
    if (sessionTenant && sessionTenant !== trimmed && sessionTenant !== "admin") {
      throw new ForbiddenException("Forbidden: cross-tenant header spoofing rejected");
    }

    const org = await this.repository.findOrganizationByIdOrSlug(trimmed);
    if (!org) {
      throw new NotFoundException(`Tenant not found for identifier: ${trimmed}`);
    }

    return org;
  }

  async registerSubBranch(dto: RegisterSubBranchDto) {
    if (!dto || typeof dto !== "object") {
      throw new BadRequestException("Payload must be an object");
    }

    const { name, location, parentOrganizationId } = dto;

    if (typeof name !== "string") {
      throw new BadRequestException("Field 'name' is required");
    }

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      throw new BadRequestException("Field 'name' must be at least 2 characters");
    }

    if (name.length > 255) {
      throw new BadRequestException("Field 'name' exceeds maximum 255 characters");
    }

    if (typeof location !== "string") {
      throw new BadRequestException("Field 'location' is required");
    }

    const trimmedLocation = location.trim();
    if (trimmedLocation.length < 2) {
      throw new BadRequestException("Field 'location' must be at least 2 characters");
    }

    if (location.length > 255) {
      throw new BadRequestException("Field 'location' exceeds maximum 255 characters");
    }

    let parentId: string | null = null;
    if (parentOrganizationId) {
      const parentOrg = await this.repository.findOrganizationById(parentOrganizationId);
      if (!parentOrg) {
        throw new NotFoundException("Parent organization not found");
      }
      parentId = parentOrganizationId;
    }

    // Generate collision-free slug (handles Nepali/Unicode)
    let baseSlug = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!baseSlug) {
      baseSlug = `branch-${Math.random().toString(36).substring(2, 8)}`;
    }

    let slug = baseSlug;
    let counter = 1;
    while (await this.repository.findOrganizationBySlug(slug)) {
      slug = `${baseSlug}-${counter++}`;
    }

    return await this.repository.createOrganizationAndBranch({
      name: trimmedName,
      slug,
      city: trimmedLocation,
      parentOrganizationId: parentId,
    });
  }

  async updateAssociation(branchId: string, parentOrganizationId: string | null) {
    const branch = await this.repository.findOrganizationById(branchId);
    if (!branch) {
      throw new NotFoundException("Branch not found");
    }

    if (parentOrganizationId === branchId) {
      throw new BadRequestException("Cannot associate branch as its own parent");
    }

    if (parentOrganizationId !== null && parentOrganizationId !== undefined) {
      const parentOrg = await this.repository.findOrganizationById(parentOrganizationId);
      if (!parentOrg) {
        throw new NotFoundException("Head church parent organization not found");
      }
    }

    return await this.repository.updateOrganizationParent(
      branchId,
      parentOrganizationId || null,
    );
  }

  async listBranches(tenantIdOrSlug: string, headers?: Record<string, any>) {
    const caller = await this.validateTenantContext(tenantIdOrSlug, headers);
    const headId = caller.isNetworkHead ? caller.id : caller.parentOrganizationId;
    if (!headId) return [];

    return await this.repository.findBranchesByParentId(headId);
  }

  async getDirectory(
    tenantIdOrSlug: string,
    headers?: Record<string, any>,
  ): Promise<UmbrellaDirectoryResponseDto> {
    const caller = await this.validateTenantContext(tenantIdOrSlug, headers);

    let headOrg: UmbrellaOrgRecord | null = null;
    if (caller.isNetworkHead) {
      headOrg = caller;
    } else if (caller.parentOrganizationId) {
      headOrg = await this.repository.findOrganizationById(caller.parentOrganizationId);
    }

    const allowedOrgIds = new Set<string>();
    if (headOrg) {
      allowedOrgIds.add(headOrg.id);
      const branches = await this.repository.findBranchesByParentId(headOrg.id);
      for (const b of branches) {
        allowedOrgIds.add(b.id);
      }
    } else {
      allowedOrgIds.add(caller.id);
    }

    const rawBranches = await this.repository.findVisibleBranchesByOrgIds(
      Array.from(allowedOrgIds),
    );

    const visibleBranches: UmbrellaBranchEntryDto[] = [];
    for (const org of rawBranches) {
      if (org.isActive === false) continue;
      if (org.umbrellaVisibility !== true) continue;

      const bEntry: UmbrellaBranchEntryDto = {
        id: org.id,
        name: org.name,
      };

      const fields = org.umbrellaVisibleFields || {};
      if (fields.city === true) bEntry.city = org.city ?? null;
      if (fields.address === true) bEntry.address = org.address ?? null;
      if (fields.phone === true) bEntry.phone = org.phone ?? null;
      if (fields.email === true) bEntry.email = org.email ?? null;

      visibleBranches.push(bEntry);
    }

    const rawMembers = await this.repository.findVisibleMembersByOrgIds(
      Array.from(allowedOrgIds),
    );

    const visibleMembers: UmbrellaMemberEntryDto[] = [];
    for (const mem of rawMembers) {
      if (mem.memberStatus === "INACTIVE") continue;
      if (mem.umbrellaVisibility !== true) continue;

      const mEntry: UmbrellaMemberEntryDto = {
        id: mem.id,
        fullName: mem.fullName,
        branchId: mem.branchId,
        branchName: mem.branchName,
      };

      const fields = mem.umbrellaVisibleFields || {};
      if (fields.phone === true) mEntry.phone = mem.phone ?? null;
      if (fields.email === true) mEntry.email = mem.email ?? null;
      if (fields.address === true) mEntry.address = mem.address ?? null;
      if (fields.churchRole === true) mEntry.churchRole = mem.churchRole ?? null;

      visibleMembers.push(mEntry);
    }

    return {
      umbrella: headOrg
        ? {
            headChurchId: headOrg.id,
            headChurchName: headOrg.name,
          }
        : null,
      branches: visibleBranches,
      members: visibleMembers,
    };
  }

  async getBranchVisibility(tenantIdOrSlug: string, headers?: Record<string, any>) {
    const branch = await this.validateTenantContext(tenantIdOrSlug, headers);
    return {
      umbrellaVisibility: branch.umbrellaVisibility,
      umbrellaVisibleFields: branch.umbrellaVisibleFields || {},
    };
  }

  async updateBranchVisibility(
    tenantIdOrSlug: string,
    dto: UpdateBranchVisibilityDto,
    headers?: Record<string, any>,
  ) {
    const branch = await this.validateTenantContext(tenantIdOrSlug, headers);

    if (!dto || typeof dto !== "object" || Object.keys(dto).length === 0) {
      throw new BadRequestException("Empty update body rejected");
    }

    if (dto.branchId && dto.branchId !== branch.id) {
      throw new ForbiddenException("Forbidden: cross-tenant visibility mutation rejected");
    }

    if (dto.umbrellaVisibility !== undefined) {
      if (typeof dto.umbrellaVisibility !== "boolean") {
        throw new BadRequestException("Field 'umbrellaVisibility' must be a boolean");
      }
    }

    let sanitizedFields: Record<string, boolean> | undefined = undefined;
    if (dto.umbrellaVisibleFields !== undefined) {
      if (
        typeof dto.umbrellaVisibleFields !== "object" ||
        Array.isArray(dto.umbrellaVisibleFields) ||
        dto.umbrellaVisibleFields === null
      ) {
        throw new BadRequestException("Field 'umbrellaVisibleFields' must be an object");
      }

      for (const [k, v] of Object.entries(dto.umbrellaVisibleFields)) {
        if (typeof v !== "boolean") {
          throw new BadRequestException(`Value for field '${k}' must be a boolean`);
        }
      }

      const allowedFields = ["city", "address", "phone", "email", "memberCount"];
      sanitizedFields = {};
      for (const field of allowedFields) {
        if (dto.umbrellaVisibleFields[field] !== undefined) {
          sanitizedFields[field] = dto.umbrellaVisibleFields[field];
        }
      }
    }

    const updated = await this.repository.updateBranchVisibility(
      branch.id,
      dto.umbrellaVisibility,
      sanitizedFields,
    );

    return {
      umbrellaVisibility: updated ? updated.umbrellaVisibility : branch.umbrellaVisibility,
      umbrellaVisibleFields: updated
        ? updated.umbrellaVisibleFields
        : branch.umbrellaVisibleFields || {},
    };
  }

  async getMemberVisibility(
    tenantIdOrSlug: string,
    memberIdHeader: string | undefined,
    headers?: Record<string, any>,
  ) {
    await this.validateTenantContext(tenantIdOrSlug, headers);

    if (!memberIdHeader) {
      throw new BadRequestException("Missing x-member-id header");
    }

    const member = await this.repository.findMemberById(memberIdHeader);
    if (!member) {
      throw new NotFoundException("Member not found");
    }

    return {
      umbrellaVisibility: member.umbrellaVisibility,
      umbrellaVisibleFields: member.umbrellaVisibleFields || {},
    };
  }

  async updateMemberVisibility(
    tenantIdOrSlug: string,
    memberIdHeader: string | undefined,
    dto: UpdateMemberVisibilityDto,
    headers?: Record<string, any>,
  ) {
    await this.validateTenantContext(tenantIdOrSlug, headers);

    if (!memberIdHeader) {
      throw new BadRequestException("Missing x-member-id header");
    }

    if (!dto || typeof dto !== "object" || Object.keys(dto).length === 0) {
      throw new BadRequestException("Empty update body rejected");
    }

    if (dto.memberId && dto.memberId !== memberIdHeader) {
      throw new ForbiddenException(
        "Forbidden: cannot alter privacy preferences for another member",
      );
    }

    const member = await this.repository.findMemberById(memberIdHeader);
    if (!member) {
      throw new NotFoundException("Member not found");
    }

    if (dto.umbrellaVisibility !== undefined) {
      if (typeof dto.umbrellaVisibility !== "boolean") {
        throw new BadRequestException("Field 'umbrellaVisibility' must be a boolean");
      }
    }

    let sanitizedFields: Record<string, boolean> | undefined = undefined;
    if (dto.umbrellaVisibleFields !== undefined) {
      if (
        typeof dto.umbrellaVisibleFields !== "object" ||
        Array.isArray(dto.umbrellaVisibleFields) ||
        dto.umbrellaVisibleFields === null
      ) {
        throw new BadRequestException("Field 'umbrellaVisibleFields' must be an object");
      }

      for (const [k, v] of Object.entries(dto.umbrellaVisibleFields)) {
        if (typeof v !== "boolean") {
          throw new BadRequestException(`Value for field '${k}' must be a boolean`);
        }
      }

      const allowedFields = ["phone", "email", "address", "churchRole"];
      sanitizedFields = {};
      for (const field of allowedFields) {
        if (dto.umbrellaVisibleFields[field] !== undefined) {
          sanitizedFields[field] = dto.umbrellaVisibleFields[field];
        }
      }
    }

    const updated = await this.repository.updateMemberVisibility(
      memberIdHeader,
      dto.umbrellaVisibility,
      sanitizedFields,
    );

    return {
      umbrellaVisibility: updated ? updated.umbrellaVisibility : member.umbrellaVisibility,
      umbrellaVisibleFields: updated
        ? updated.umbrellaVisibleFields
        : member.umbrellaVisibleFields || {},
    };
  }
}
