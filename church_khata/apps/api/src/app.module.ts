import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./auth/auth.module";
import { HealthController } from "./modules/health/health.controller";
import { FinanceModule } from "./modules/finance/finance.module";
import { MembersModule } from "./modules/members/members.module";
import { TransfersModule } from "./modules/transfers/transfers.module";
import { PastoralCareModule } from "./modules/pastoral-care/pastoral-care.module";
import { ApprovalsModule } from "./modules/approvals/approvals.module";
import { AttendanceModule } from "./modules/attendance/attendance.module";
import { RostersModule } from "./modules/rosters/rosters.module";
import { MemberPortalModule } from "./modules/member-portal/member-portal.module";
import { AdminModule } from "./modules/admin/admin.module";
import { UmbrellaModule } from "./modules/umbrella/umbrella.module";
import { BranchesModule } from "./modules/branches/branches.module";

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    FinanceModule,
    MembersModule,
    TransfersModule,
    PastoralCareModule,
    ApprovalsModule,
    AttendanceModule,
    RostersModule,
    MemberPortalModule,
    AdminModule,
    UmbrellaModule,
    BranchesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {
  healthController = new HealthController();
  financeModule = FinanceModule;
  transfersModule = TransfersModule;
}
