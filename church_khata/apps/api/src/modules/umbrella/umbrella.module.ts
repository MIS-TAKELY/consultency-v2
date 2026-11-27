import { Module } from "@nestjs/common";
import { DatabaseModule } from "../../database/database.module";
import { UmbrellaController } from "./umbrella.controller";
import { UmbrellaService } from "./umbrella.service";
import { UmbrellaRepository } from "./umbrella.repository";

@Module({
  imports: [DatabaseModule],
  controllers: [UmbrellaController],
  providers: [UmbrellaService, UmbrellaRepository],
  exports: [UmbrellaService, UmbrellaRepository],
})
export class UmbrellaModule {}
