import {
  Controller,
  Post,
  Put,
  Get,
  Body,
  Param,
  Headers,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from "@nestjs/common";
import { UmbrellaService } from "./umbrella.service";
import {
  RegisterSubBranchDto,
  UpdateBranchAssociationDto,
  UpdateBranchVisibilityDto,
  UpdateMemberVisibilityDto,
} from "./dto";

@Controller("api/v1/umbrella")
export class UmbrellaController {
  constructor(private readonly umbrellaService: UmbrellaService) {}

  @Post("branches")
  @HttpCode(HttpStatus.CREATED)
  async registerBranch(@Body() dto: RegisterSubBranchDto) {
    return await this.umbrellaService.registerSubBranch(dto);
  }

  @Put("branches/:id/association")
  @HttpCode(HttpStatus.OK)
  async updateBranchAssociation(
    @Param("id") id: string,
    @Body() dto: UpdateBranchAssociationDto,
  ) {
    return await this.umbrellaService.updateAssociation(id, dto?.parentOrganizationId);
  }

  @Post("associations")
  @HttpCode(HttpStatus.OK)
  async updateAssociation(@Body() dto: UpdateBranchAssociationDto) {
    const targetId = dto?.branchId || dto?.organizationId;
    if (!targetId) {
      throw new BadRequestException("Field 'branchId' or 'organizationId' is required");
    }
    return await this.umbrellaService.updateAssociation(targetId, dto.parentOrganizationId);
  }

  @Get("branches")
  @HttpCode(HttpStatus.OK)
  async listBranches(
    @Headers("x-tenant-id") rawTenantId?: string,
    @Headers("x-tenant-slug") rawTenantSlug?: string,
    @Headers() headers?: Record<string, any>,
  ) {
    const tenantId = rawTenantId || rawTenantSlug || headers?.["x-tenant-id"] || headers?.["x-tenant-slug"];
    return await this.umbrellaService.listBranches(tenantId, headers);
  }

  @Get("directory")
  @HttpCode(HttpStatus.OK)
  async getDirectory(
    @Headers("x-tenant-id") rawTenantId?: string,
    @Headers("x-tenant-slug") rawTenantSlug?: string,
    @Headers() headers?: Record<string, any>,
  ) {
    const tenantId = rawTenantId || rawTenantSlug || headers?.["x-tenant-id"] || headers?.["x-tenant-slug"];
    return await this.umbrellaService.getDirectory(tenantId, headers);
  }

  @Get("visibility/branch")
  @HttpCode(HttpStatus.OK)
  async getBranchVisibility(
    @Headers("x-tenant-id") rawTenantId?: string,
    @Headers("x-tenant-slug") rawTenantSlug?: string,
    @Headers() headers?: Record<string, any>,
  ) {
    const tenantId = rawTenantId || rawTenantSlug || headers?.["x-tenant-id"] || headers?.["x-tenant-slug"];
    return await this.umbrellaService.getBranchVisibility(tenantId, headers);
  }

  @Put("visibility/branch")
  @HttpCode(HttpStatus.OK)
  async updateBranchVisibility(
    @Body() dto: UpdateBranchVisibilityDto,
    @Headers("x-tenant-id") rawTenantId?: string,
    @Headers("x-tenant-slug") rawTenantSlug?: string,
    @Headers() headers?: Record<string, any>,
  ) {
    const tenantId = rawTenantId || rawTenantSlug || headers?.["x-tenant-id"] || headers?.["x-tenant-slug"];
    return await this.umbrellaService.updateBranchVisibility(tenantId, dto, headers);
  }

  @Get("visibility/member")
  @HttpCode(HttpStatus.OK)
  async getMemberVisibility(
    @Headers("x-tenant-id") rawTenantId?: string,
    @Headers("x-tenant-slug") rawTenantSlug?: string,
    @Headers("x-member-id") rawMemberId?: string,
    @Headers() headers?: Record<string, any>,
  ) {
    const tenantId = rawTenantId || rawTenantSlug || headers?.["x-tenant-id"] || headers?.["x-tenant-slug"];
    const memberId = rawMemberId || headers?.["x-member-id"];
    return await this.umbrellaService.getMemberVisibility(tenantId, memberId, headers);
  }

  @Put("visibility/member")
  @HttpCode(HttpStatus.OK)
  async updateMemberVisibility(
    @Body() dto: UpdateMemberVisibilityDto,
    @Headers("x-tenant-id") rawTenantId?: string,
    @Headers("x-tenant-slug") rawTenantSlug?: string,
    @Headers("x-member-id") rawMemberId?: string,
    @Headers() headers?: Record<string, any>,
  ) {
    const tenantId = rawTenantId || rawTenantSlug || headers?.["x-tenant-id"] || headers?.["x-tenant-slug"];
    const memberId = rawMemberId || headers?.["x-member-id"];
    return await this.umbrellaService.updateMemberVisibility(tenantId, memberId, dto, headers);
  }
}
