import { Module } from "@nestjs/common";
import { TransferRepository } from "./repositories/transfer.repository";
import { CreateTransferRequestService } from "./services/create-transfer-request.service";
import { ClearTransferService } from "./services/clear-transfer.service";
import { AcceptTransferService } from "./services/accept-transfer.service";
import { CreateTransferRequestController } from "./controllers/create-transfer-request.controller";
import { TransfersController } from "./controllers/transfers.controller";
import { MembersModule } from "../members/members.module";

@Module({
  imports: [MembersModule],
  controllers: [CreateTransferRequestController, TransfersController],
  providers: [
    TransferRepository,
    CreateTransferRequestService,
    ClearTransferService,
    AcceptTransferService,
  ],
  exports: [
    TransferRepository,
    CreateTransferRequestService,
    ClearTransferService,
    AcceptTransferService,
  ],
})
export class TransfersModule {
  static service = new CreateTransferRequestService();
  static controller = new CreateTransferRequestController(TransfersModule.service);
}
