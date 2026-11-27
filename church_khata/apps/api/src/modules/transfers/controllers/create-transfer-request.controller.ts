import { Controller, Post, Body, UseGuards } from "@nestjs/common";
import { CreateTransferRequestService, CreateTransferRequestDto } from "../services/create-transfer-request.service";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";

@Controller("transfers")
@UseGuards(TenantContextGuard)
export class CreateTransferRequestController {
  constructor(private readonly service: CreateTransferRequestService) {}

  @Post()
  async create(@Body() dto: CreateTransferRequestDto) {
    return this.service.execute(dto);
  }
}
