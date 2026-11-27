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
import { DutyRosterRepository } from "../repositories/duty-roster.repository";
import { RequestRosterSwapService, RequestRosterSwapDto } from "../services/request-roster-swap.service";

@Controller("api/v1/rosters")
@UseGuards(TenantContextGuard)
export class RostersController {
  constructor(
    private readonly repository: DutyRosterRepository,
    private readonly swapService: RequestRosterSwapService,
  ) {}

  @Get()
  async getRosters(@Headers("x-tenant-id") tenantId: string = "default-tenant") {
    return this.repository.findAll(tenantId);
  }

  @Post(":id/swap")
  async requestSwap(
    @Param("id") id: string,
    @Body() body: Omit<RequestRosterSwapDto, "rosterId">,
  ) {
    return this.swapService.execute({
      rosterId: id,
      ...body,
    });
  }
}
