import { Controller, Get, Post, Body, Headers, UseGuards } from "@nestjs/common";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";
import { PastoralCareRepository } from "../repositories/pastoral-care.repository";
import { LogCareCaseService, LogCareCaseDto } from "../services/log-care-case.service";

@Controller("api/v1/pastoral-care")
@UseGuards(TenantContextGuard)
export class PastoralCareController {
  constructor(
    private readonly repository: PastoralCareRepository,
    private readonly logCareService: LogCareCaseService,
  ) {}

  @Get()
  async getCases(@Headers("x-tenant-id") tenantId: string = "default-tenant") {
    return this.repository.findAll(tenantId);
  }

  @Post()
  async logCase(
    @Body() body: Omit<LogCareCaseDto, "organizationId" | "branchId">,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-branch-id") branchId: string = "default-branch",
  ) {
    return this.logCareService.execute({
      ...body,
      organizationId: tenantId,
      branchId,
    });
  }
}
