import { Module } from "@nestjs/common";
import { ApprovalsRepository } from "./repositories/approvals.repository";
import { ResolveApprovalService } from "./services/resolve-approval.service";
import { ApprovalsController } from "./controllers/approvals.controller";

@Module({
  controllers: [ApprovalsController],
  providers: [ApprovalsRepository, ResolveApprovalService],
  exports: [ApprovalsRepository, ResolveApprovalService],
})
export class ApprovalsModule {}
