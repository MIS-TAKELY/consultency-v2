import { Module } from "@nestjs/common";
import { DutyRosterRepository } from "./repositories/duty-roster.repository";
import { RequestRosterSwapService } from "./services/request-roster-swap.service";
import { RostersController } from "./controllers/rosters.controller";

@Module({
  controllers: [RostersController],
  providers: [DutyRosterRepository, RequestRosterSwapService],
  exports: [DutyRosterRepository, RequestRosterSwapService],
})
export class RostersModule {}
