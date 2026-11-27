import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Headers,
  UseGuards,
} from "@nestjs/common";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";
import { TransferRepository } from "../repositories/transfer.repository";
import { CreateTransferRequestService, CreateTransferRequestDto } from "../services/create-transfer-request.service";
import { ClearTransferService, ClearTransferDto } from "../services/clear-transfer.service";
import { AcceptTransferService, AcceptTransferDto } from "../services/accept-transfer.service";

@Controller("api/v1/transfers")
@UseGuards(TenantContextGuard)
export class TransfersController {
  constructor(
    private readonly transferRepository: TransferRepository,
    private readonly createTransferService: CreateTransferRequestService,
    private readonly clearTransferService: ClearTransferService,
    private readonly acceptTransferService: AcceptTransferService,
  ) {}

  @Get()
  async getTransfers(@Headers("x-tenant-id") tenantId: string = "default-tenant") {
    return this.transferRepository.findAll(tenantId);
  }

  @Post()
  async createTransfer(
    @Body() body: Omit<CreateTransferRequestDto, "sourceTenantId" | "sourceBranchId">,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-branch-id") branchId: string = "default-branch",
  ) {
    return this.createTransferService.execute({
      ...body,
      sourceTenantId: tenantId,
      sourceBranchId: branchId,
    });
  }

  @Post(":id/clear")
  async clearTransfer(
    @Param("id") id: string,
    @Body() body: Omit<ClearTransferDto, "transferId">,
  ) {
    return this.clearTransferService.execute({
      transferId: id,
      ...body,
    });
  }

  @Post(":id/accept")
  async acceptTransfer(
    @Param("id") id: string,
    @Body() body: Omit<AcceptTransferDto, "transferId">,
  ) {
    return this.acceptTransferService.execute({
      transferId: id,
      ...body,
    });
  }
}
