import { Module } from "@nestjs/common";
import { FundRepository } from "./repositories/fund.repository";
import { VoucherRepository } from "./repositories/voucher.repository";
import { GivingBatchRepository } from "./repositories/giving-batch.repository";
import { RecordOfferingService } from "./services/record-offering.service";
import { RecordExpenseService } from "./services/record-expense.service";
import { GetFundBalancesService } from "./services/get-fund-balances.service";
import { RecordInKindService } from "./services/record-inkind.service";
import { SetupOpeningBalancesService } from "./services/setup-opening-balances.service";
import { ImportHistoricalGivingService } from "./services/import-historical-giving.service";
import { RecordOfferingController } from "./controllers/record-offering.controller";
import { FinanceController } from "./controllers/finance.controller";

@Module({
  controllers: [RecordOfferingController, FinanceController],
  providers: [
    FundRepository,
    VoucherRepository,
    GivingBatchRepository,
    RecordOfferingService,
    RecordExpenseService,
    GetFundBalancesService,
    RecordInKindService,
    SetupOpeningBalancesService,
    ImportHistoricalGivingService,
  ],
  exports: [
    FundRepository,
    VoucherRepository,
    GivingBatchRepository,
    RecordOfferingService,
    RecordExpenseService,
    GetFundBalancesService,
    RecordInKindService,
    SetupOpeningBalancesService,
    ImportHistoricalGivingService,
  ],
})
export class FinanceModule {
  static fundRepository = new FundRepository();
  static recordOfferingService = new RecordOfferingService(FinanceModule.fundRepository);
  static recordOfferingController = new RecordOfferingController(
    FinanceModule.recordOfferingService,
  );
}
