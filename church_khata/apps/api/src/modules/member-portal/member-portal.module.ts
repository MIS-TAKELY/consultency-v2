import { Module } from "@nestjs/common";
import { MemberPortalService } from "./services/member-portal.service";
import { MemberPortalController } from "./controllers/member-portal.controller";
import { MembersModule } from "../members/members.module";
import { RostersModule } from "../rosters/rosters.module";

@Module({
  imports: [MembersModule, RostersModule],
  controllers: [MemberPortalController],
  providers: [MemberPortalService],
  exports: [MemberPortalService],
})
export class MemberPortalModule {}
