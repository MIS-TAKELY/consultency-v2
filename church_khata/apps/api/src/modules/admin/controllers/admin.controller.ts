import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from "@nestjs/common";
import { SuperAdminGuard } from "../../../common/guards/super-admin.guard";
import { AdminService } from "../services/admin.service";
import {
  BanTenantUserDto,
  CreateTenantBranchDto,
  CreateTenantDto,
  CreateTenantUserDto,
  SendPasswordResetDto,
  UpdateSettingsDto,
  UpdateTenantBranchDto,
  UpdateTenantDto,
  UpdateTenantPlanDto,
  UpdateTenantStatusDto,
} from "../dto";

@Controller("api/v1/admin")
@UseGuards(SuperAdminGuard)
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @Get("tenants")
  async getTenants() {
    return this.service.getTenants();
  }

  @Post("tenants")
  async createTenant(@Body() body: CreateTenantDto) {
    return this.service.createTenant(body);
  }

  @Get("tenants/:id")
  async getTenantDetail(@Param("id") id: string) {
    return this.service.getTenantDetail(id);
  }

  @Patch("tenants/:id")
  async updateTenant(
    @Param("id") id: string,
    @Body() body: UpdateTenantDto,
  ) {
    return this.service.updateTenant(id, body);
  }

  @Patch("tenants/:id/profile")
  async updateTenantProfile(
    @Param("id") id: string,
    @Body() body: UpdateTenantDto,
  ) {
    return this.service.updateTenantProfile(id, body);
  }

  @Post("tenants/:id/password-reset")
  async sendPasswordReset(
    @Param("id") id: string,
    @Body() body: SendPasswordResetDto,
  ) {
    return this.service.sendPasswordReset(id, body);
  }

  @Get("tenants/:id/users")
  async getTenantUsers(@Param("id") id: string) {
    return this.service.getTenantUsers(id);
  }

  @Post("tenants/:id/users")
  async createTenantUser(
    @Param("id") id: string,
    @Body() body: CreateTenantUserDto,
  ) {
    return this.service.createTenantUser(id, body);
  }

  @Patch("tenants/:id/users/:userId/ban")
  async banTenantUser(
    @Param("id") id: string,
    @Param("userId") userId: string,
    @Body() body: BanTenantUserDto,
  ) {
    return this.service.banTenantUser(id, userId, body);
  }

  @Post("tenants/:id/users/:userId/reset-password")
  async resetUserPassword(
    @Param("id") id: string,
    @Param("userId") userId: string,
  ) {
    return this.service.resetUserPassword(id, userId);
  }

  @Post("tenants/:id/users/:userId/reset-pin")
  async resetUserPin(
    @Param("id") id: string,
    @Param("userId") userId: string,
  ) {
    return this.service.resetUserPin(id, userId);
  }

  @Post("tenants/:id/users/:userId/revoke-sessions")
  async revokeUserSessions(
    @Param("id") id: string,
    @Param("userId") userId: string,
  ) {
    return this.service.revokeUserSessions(id, userId);
  }

  @Post("tenants/:id/revoke-sessions")
  async revokeTenantSessions(@Param("id") id: string) {
    return this.service.revokeTenantSessions(id);
  }

  @Post("tenants/:id/branches")
  async createTenantBranch(
    @Param("id") id: string,
    @Body() body: CreateTenantBranchDto,
  ) {
    return this.service.createTenantBranch(id, body);
  }

  @Patch("tenants/:id/branches/:branchId")
  async updateTenantBranch(
    @Param("id") id: string,
    @Param("branchId") branchId: string,
    @Body() body: UpdateTenantBranchDto,
  ) {
    return this.service.updateTenantBranch(id, branchId, body);
  }

  @Patch("tenants/:id/status")
  async updateTenantStatus(
    @Param("id") id: string,
    @Body() body: UpdateTenantStatusDto,
  ) {
    return this.service.updateTenantStatus(id, body?.status, body?.reason);
  }

  @Patch("tenants/:id/plan")
  async updateTenantPlan(
    @Param("id") id: string,
    @Body() body: UpdateTenantPlanDto,
  ) {
    return this.service.updateTenantPlan(id, body?.plan);
  }

  @Delete("tenants/:id")
  async deleteTenant(@Param("id") id: string) {
    return this.service.deleteTenant(id);
  }

  @Post("tenants/:id/restore")
  async restoreTenant(@Param("id") id: string) {
    return this.service.restoreTenant(id);
  }

  @Get("metrics")
  async getMetrics() {
    return this.service.getMetrics();
  }

  @Get("audit-logs")
  async getAuditLogs(@Query("tenantId") tenantId?: string) {
    return this.service.getAuditLogs(tenantId);
  }

  @Get("subscriptions")
  async getSubscriptions() {
    return this.service.getSubscriptions();
  }

  @Get("settings")
  getSettings() {
    return this.service.getSettings();
  }

  @Post("settings")
  updateSettings(@Body() body: UpdateSettingsDto) {
    return this.service.updateSettings(body);
  }
}
