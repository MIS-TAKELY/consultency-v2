import { Module } from "@nestjs/common";
import { BranchesController } from "./branches.controller";
import { AdminModule } from "../admin/admin.module";
import { BranchReportsService } from "./branch-reports.service";

@Module({
  imports: [AdminModule],
  controllers: [BranchesController],
  providers: [BranchReportsService],
})
export class BranchesModule {}
