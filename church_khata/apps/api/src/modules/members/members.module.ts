import { Module } from "@nestjs/common";
import { MemberRepository } from "./repositories/member.repository";
import { FamilyRepository } from "./repositories/family.repository";
import { RelationshipRepository } from "./repositories/relationship.repository";
import { RegisterMemberService } from "./services/register-member.service";
import { GetFamilyTreeService } from "./services/get-family-tree.service";
import { MembersController } from "./controllers/members.controller";

@Module({
  controllers: [MembersController],
  providers: [
    MemberRepository,
    FamilyRepository,
    RelationshipRepository,
    RegisterMemberService,
    GetFamilyTreeService,
  ],
  exports: [
    MemberRepository,
    FamilyRepository,
    RelationshipRepository,
    RegisterMemberService,
    GetFamilyTreeService,
  ],
})
export class MembersModule {}
