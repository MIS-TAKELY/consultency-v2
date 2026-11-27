import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Headers,
  UseGuards,
} from "@nestjs/common";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";
import { ApprovalsRepository } from "../repositories/approvals.repository";
import { ResolveApprovalService, ResolveApprovalDto } from "../services/resolve-approval.service";

@Controller("api/v1/approvals")
@UseGuards(TenantContextGuard)
export class ApprovalsController {
  constructor(
    private readonly repository: ApprovalsRepository,
    private readonly resolveService: ResolveApprovalService,
  ) {}

  @Get()
  async getPendingApprovals(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
  ) {
    return this.repository.findAll(tenantId);
  }

  @Post(":id/resolve")
  async resolve(
    @Param("id") id: string,
    @Body() body: Omit<ResolveApprovalDto, "approvalId">,
  ) {
    return this.resolveService.execute({
      approvalId: id,
      ...body,
    });
  }
}
