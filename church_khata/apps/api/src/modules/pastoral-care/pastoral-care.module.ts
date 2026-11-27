import { Module } from "@nestjs/common";
import { PastoralCareRepository } from "./repositories/pastoral-care.repository";
import { LogCareCaseService } from "./services/log-care-case.service";
import { PastoralCareController } from "./controllers/pastoral-care.controller";

@Module({
  controllers: [PastoralCareController],
  providers: [PastoralCareRepository, LogCareCaseService],
  exports: [PastoralCareRepository, LogCareCaseService],
})
export class PastoralCareModule {}
