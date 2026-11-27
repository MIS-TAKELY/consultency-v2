import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Headers,
  Req,
  UseGuards,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";
import { MemberRepository } from "../repositories/member.repository";
import { FamilyRepository } from "../repositories/family.repository";
import { RelationshipRepository } from "../repositories/relationship.repository";
import { RegisterMemberService, RegisterMemberDto } from "../services/register-member.service";
import { GetFamilyTreeService } from "../services/get-family-tree.service";

@Controller("api/v1")
@UseGuards(TenantContextGuard)
export class MembersController {
  constructor(
    private readonly memberRepository: MemberRepository,
    private readonly familyRepository: FamilyRepository,
    private readonly relationshipRepository: RelationshipRepository,
    private readonly registerMemberService: RegisterMemberService,
    private readonly getFamilyTreeService: GetFamilyTreeService,
  ) {}

  private resolveTenant(headerTenantId?: string, req?: any): string {
    return (
      (headerTenantId && headerTenantId !== "default-tenant"
        ? headerTenantId
        : null) ||
      req?.tenantId ||
      headerTenantId ||
      "default-tenant"
    );
  }

  // ---------------------------------------------------------------------------
  // Members Endpoints
  // ---------------------------------------------------------------------------

  @Get("members")
  async getMembers(
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
    @Query("branchId") queryBranchId?: string,
    @Headers("x-branch-id") headerBranchId?: string,
  ) {
    const tenantId = this.resolveTenant(headerTenantId, req);
    const rawBranch =
      queryBranchId && queryBranchId.trim()
        ? queryBranchId.trim()
        : headerBranchId && headerBranchId.trim()
          ? headerBranchId.trim()
          : undefined;
    const branchScope =
      rawBranch && rawBranch !== "ALL" && rawBranch !== "default-branch"
        ? rawBranch
        : undefined;
    const members = await this.memberRepository.findAll(tenantId, branchScope);
    const families = await this.familyRepository.findAll(tenantId);
    const familyMap = new Map(families.map((f) => [f.id, f]));

    return members.map((m) => {
      const fam = m.familyId ? familyMap.get(m.familyId) : null;
      return {
        ...m,
        householdName: fam?.name || (m.familyId ? `${m.fullName} Family Household` : undefined),
        isHeadOfHousehold: m.familyRole === "HEAD",
      };
    });
  }

  @Get("members/:id")
  async getMemberById(
    @Param("id") id: string,
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
  ) {
    const tenantId =
      headerTenantId || req?.tenantId
        ? this.resolveTenant(headerTenantId, req)
        : undefined;
    const member = await this.memberRepository.findById(id, tenantId);
    if (!member) {
      throw new NotFoundException(`Member not found: ${id}`);
    }
    return member;
  }

  @Patch("members/:id")
  async updateMember(
    @Param("id") id: string,
    @Body() body: any,
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
  ) {
    const tenantId =
      headerTenantId || req?.tenantId
        ? this.resolveTenant(headerTenantId, req)
        : undefined;
    const updated = await this.memberRepository.update(id, body, tenantId);
    if (!updated) {
      throw new NotFoundException(`Member not found: ${id}`);
    }
    return updated;
  }

  @Post("members")
  async registerMember(
    @Body() body: Omit<RegisterMemberDto, "organizationId">,
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
    @Headers("x-branch-id") headerBranchId?: string,
  ) {
    const tenantId = this.resolveTenant(headerTenantId, req);
    const trimmedHeaderBranch =
      typeof headerBranchId === "string" ? headerBranchId.trim() : "";
    const effectiveBranchId =
      body.branchId !== undefined
        ? body.branchId
        : trimmedHeaderBranch &&
            trimmedHeaderBranch !== "ALL" &&
            trimmedHeaderBranch !== "default-branch"
          ? trimmedHeaderBranch
          : undefined;
    const created = await this.registerMemberService.execute({
      ...body,
      branchId: effectiveBranchId,
      organizationId: tenantId,
    });
    let householdName = body.newFamilyName;
    if (created.familyId) {
      const fam = await this.familyRepository.findById(created.familyId);
      if (fam) householdName = fam.name;
    }
    return {
      ...created,
      householdName: householdName || (created.familyId ? `${created.fullName} Family Household` : undefined),
      isHeadOfHousehold: created.familyRole === "HEAD",
    };
  }

  // ---------------------------------------------------------------------------
  // Family & Kinship Graph Endpoints
  // ---------------------------------------------------------------------------

  @Get("members/:id/family-tree")
  async getFamilyTree(
    @Param("id") id: string,
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
  ) {
    const tenantId = this.resolveTenant(headerTenantId, req);
    try {
      return await this.getFamilyTreeService.execute(id, tenantId);
    } catch (err: any) {
      throw new NotFoundException(err?.message || "Member family tree not found");
    }
  }

  @Post("members/:id/relationships")
  async addRelationship(
    @Param("id") id: string,
    @Body()
    body: {
      relatedMemberId: string;
      type: "PARENT" | "CHILD" | "SPOUSE" | "SIBLING";
      nature?: "BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN";
      notes?: string;
    },
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
  ) {
    const tenantId = this.resolveTenant(headerTenantId, req);
    if (body.relatedMemberId === id) {
      throw new BadRequestException("A member cannot be related to themselves.");
    }

    const [source, related] = await Promise.all([
      this.memberRepository.findById(id),
      this.memberRepository.findById(body.relatedMemberId),
    ]);

    if (!source || !related) {
      throw new NotFoundException("Member not found");
    }

    let edgeMemberId = id;
    let edgeRelatedId = body.relatedMemberId;
    let edgeType: "PARENT" | "SPOUSE" | "SIBLING" = "PARENT";

    if (body.type === "PARENT") {
      edgeMemberId = body.relatedMemberId;
      edgeRelatedId = id;
      edgeType = "PARENT";
    } else if (body.type === "CHILD") {
      edgeMemberId = id;
      edgeRelatedId = body.relatedMemberId;
      edgeType = "PARENT";
    } else {
      const [first, second] =
        id < body.relatedMemberId ? [id, body.relatedMemberId] : [body.relatedMemberId, id];
      edgeMemberId = first;
      edgeRelatedId = second;
      edgeType = body.type;
    }

    if (edgeType === "PARENT") {
      const wouldCycle = await this.relationshipRepository.wouldCreateParentCycle(
        tenantId,
        edgeMemberId,
        edgeRelatedId,
      );
      if (wouldCycle) {
        throw new BadRequestException("Cannot create circular parental relationship.");
      }
    }

    const relId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rel-${Date.now()}`;
    return this.relationshipRepository.create({
      id: relId,
      organizationId: tenantId,
      memberId: edgeMemberId,
      relatedMemberId: edgeRelatedId,
      type: edgeType,
      nature: body.nature || "BIOLOGICAL",
      notes: body.notes,
    });
  }

  @Patch("members/:id/relationships/:relId")
  async updateRelationship(
    @Param("id") id: string,
    @Param("relId") relId: string,
    @Body()
    body: {
      nature?: "BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN";
      notes?: string;
    },
  ) {
    const updated = await this.relationshipRepository.update(relId, body);
    if (!updated) {
      throw new NotFoundException(`Relationship not found: ${relId}`);
    }
    return updated;
  }

  @Delete("members/:id/relationships/:relId")
  async deleteRelationship(
    @Param("id") id: string,
    @Param("relId") relId: string,
  ) {
    const deleted = await this.relationshipRepository.delete(relId);
    return { success: deleted };
  }

  // ---------------------------------------------------------------------------
  // Household / Families Endpoints
  // ---------------------------------------------------------------------------

  @Get("families")
  async getFamilies(
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
  ) {
    const tenantId = this.resolveTenant(headerTenantId, req);
    const families = await this.familyRepository.findAll(tenantId);
    const members = await this.memberRepository.findAll(tenantId);

    const familyMap = new Map(families.map((f) => [f.id, f]));
    // Safety check: if any member references a familyId not in families, ensure it's retrieved
    for (const m of members) {
      if (m.familyId && !familyMap.has(m.familyId)) {
        const found = await this.familyRepository.findById(m.familyId);
        if (found) {
          families.push(found);
          familyMap.set(found.id, found);
        } else {
          const synth = {
            id: m.familyId,
            organizationId: tenantId,
            name: `${m.fullName.split(" ").slice(-1)[0] || "Family"} Household`,
          };
          families.push(synth);
          familyMap.set(synth.id, synth);
        }
      }
    }

    return families.map((f) => {
      const household = members.filter((m) => m.familyId === f.id);
      return {
        ...f,
        memberCount: household.length,
        members: household,
      };
    });
  }

  @Get("families/:id")
  async getFamilyById(@Param("id") id: string) {
    const fam = await this.familyRepository.findById(id);
    if (!fam) {
      throw new NotFoundException(`Family not found: ${id}`);
    }
    const household = await this.memberRepository.findByFamilyId(id);
    return {
      family: fam,
      members: household,
    };
  }

  @Get("families/:id/family-tree")
  async getFamilyTreeByFamilyId(
    @Param("id") id: string,
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
  ) {
    const tenantId = this.resolveTenant(headerTenantId, req);
    return this.getFamilyTreeService.executeForFamily(id, tenantId);
  }

  @Post("families")
  async createFamily(
    @Body() body: { name: string; address?: any; notes?: string },
    @Headers("x-tenant-id") headerTenantId?: string,
    @Req() req?: any,
  ) {
    const tenantId = this.resolveTenant(headerTenantId, req);
    const existing = await this.familyRepository.findByName(body.name, tenantId);
    if (existing) {
      throw new BadRequestException("A family with that name already exists.");
    }
    const id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `fam-${Date.now()}`;
    return this.familyRepository.create({
      id,
      organizationId: tenantId,
      name: body.name,
      address: body.address,
      notes: body.notes,
    });
  }

  @Patch("families/:id")
  async updateFamily(
    @Param("id") id: string,
    @Body() body: { name?: string; address?: any; notes?: string },
  ) {
    const updated = await this.familyRepository.update(id, body);
    if (!updated) {
      throw new NotFoundException(`Family not found: ${id}`);
    }
    return updated;
  }
}
