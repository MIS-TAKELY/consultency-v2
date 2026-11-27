import { Controller, Post, Body, UseGuards } from "@nestjs/common";
import { RecordOfferingService, RecordOfferingDto } from "../services/record-offering.service";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";

@Controller("finance/offerings")
@UseGuards(TenantContextGuard)
export class RecordOfferingController {
  constructor(private readonly recordOfferingService: RecordOfferingService) {}

  @Post()
  async recordOffering(@Body() dto: RecordOfferingDto) {
    return this.recordOfferingService.execute(dto);
  }
}
