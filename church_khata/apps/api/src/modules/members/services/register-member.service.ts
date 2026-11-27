import {
  Injectable,
  Optional,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { MemberRepository, MemberRecord } from "../repositories/member.repository";
import { FamilyRepository } from "../repositories/family.repository";
import { RelationshipRepository } from "../repositories/relationship.repository";

let memberCodeCounter = 0;

export interface InitialRelationshipDto {
  relatedMemberId: string;
  type: "PARENT" | "CHILD" | "SPOUSE" | "SIBLING";
  nature?: "BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN";
  notes?: string;
}

export class RegisterMemberDto {
  organizationId!: string;
  branchId?: string;
  fullName!: string;
  phone!: string;
  email?: string;
  gender?: "MALE" | "FEMALE" | "OTHER";
  dateOfBirth?: string;
  baptismDate?: string;
  baptismStatus?: boolean;
  maritalStatus?: "SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED";
  profession?: string;
  professionOther?: string;
  address?: any;
  remarks?: string;
  householdMode?: "new" | "existing" | "none";
  familyId?: string;
  newFamilyName?: string;
  familyRole?: "HEAD" | "SPOUSE" | "CHILD" | "PARENT" | "SIBLING" | "RELATIVE" | "OTHER";
  membershipStatus?: "ACTIVE" | "PROSPECTIVE";
  initialRelationships?: InitialRelationshipDto[];
}

@Injectable()
export class RegisterMemberService {
  constructor(
    private readonly memberRepository: MemberRepository,
    @Optional()
    private readonly familyRepository?: FamilyRepository,
    @Optional()
    private readonly relationshipRepository?: RelationshipRepository,
  ) {}

  async execute(dto: RegisterMemberDto): Promise<MemberRecord> {
    const fullName =
      dto.fullName ||
      [(dto as any).firstName, (dto as any).lastName].filter(Boolean).join(" ");

    if (!fullName || !dto.phone) {
      throw new BadRequestException(
        "Full name and phone number are required for membership registration.",
      );
    }

    let parsedDob: Date | undefined;
    if (
      dto.dateOfBirth !== undefined &&
      dto.dateOfBirth !== null &&
      dto.dateOfBirth !== ""
    ) {
      parsedDob = new Date(dto.dateOfBirth);
      if (Number.isNaN(parsedDob.getTime())) {
        throw new BadRequestException("Invalid dateOfBirth format.");
      }
    }

    let parsedBaptismDate: Date | undefined;
    if (
      dto.baptismDate !== undefined &&
      dto.baptismDate !== null &&
      dto.baptismDate !== ""
    ) {
      parsedBaptismDate = new Date(dto.baptismDate);
      if (Number.isNaN(parsedBaptismDate.getTime())) {
        throw new BadRequestException("Invalid baptismDate format.");
      }
    }

    const existing = await this.memberRepository.findByPhone(dto.phone, dto.organizationId);
    if (existing) {
      throw new ConflictException(
        "Member with this phone number is already registered in this church.",
      );
    }

    await this.memberRepository.resolveAndValidateBranch?.(
      dto.organizationId,
      dto.branchId,
    );

    let assignedFamilyId = dto.householdMode === "none" ? undefined : dto.familyId;
    let createdFamilyId: string | undefined;

    // Handle new household creation
    if (dto.householdMode === "new" && dto.newFamilyName && this.familyRepository) {
      const familyName = dto.newFamilyName.trim();
      if (!familyName) {
        throw new BadRequestException("New family name cannot be empty.");
      }
      let fam = await this.familyRepository.findByName(familyName, dto.organizationId);
      if (!fam) {
        const newFamId =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `fam-${Date.now()}`;
        try {
          fam = await this.familyRepository.create({
            id: newFamId,
            organizationId: dto.organizationId,
            name: familyName,
            address: dto.address,
          });
          createdFamilyId = fam.id;
        } catch (err) {
          if (err instanceof ConflictException) {
            fam = await this.familyRepository.findByName(
              familyName,
              dto.organizationId,
            );
            if (!fam) {
              throw err;
            }
          } else {
            throw err;
          }
        }
      }
      assignedFamilyId = fam.id;
    }

    memberCodeCounter = (memberCodeCounter + 1) % 10000;
    const memberCode = `MEM-${Date.now().toString().slice(-6)}${String(memberCodeCounter).padStart(4, "0")}${Math.floor(10 + Math.random() * 90)}`;

    let created: MemberRecord;
    try {
      created = await this.memberRepository.create({
        organizationId: dto.organizationId,
        branchId: dto.branchId,
        memberCode,
        fullName,
        phone: dto.phone,
        email: dto.email,
        gender: dto.gender,
        dob: parsedDob,
        baptismDate: parsedBaptismDate,
        baptismStatus: dto.baptismStatus ?? Boolean(parsedBaptismDate),
        maritalStatus: dto.maritalStatus,
        profession: dto.profession,
        address: dto.address,
        familyId: assignedFamilyId,
        familyRole: dto.familyRole,
        membershipStatus: dto.membershipStatus || "ACTIVE",
      });
    } catch (err) {
      if (createdFamilyId && this.familyRepository?.delete) {
        await this.familyRepository
          .delete(createdFamilyId, dto.organizationId)
          .catch(() => {});
      }
      throw err;
    }

    // Handle inline initial relationships
    const createdRelationships = new Set<string>();
    if (dto.initialRelationships && dto.initialRelationships.length > 0 && this.relationshipRepository) {
      for (const rel of dto.initialRelationships) {
        if (!rel.relatedMemberId || rel.relatedMemberId === created.id) continue;

        let edgeMemberId = created.id;
        let edgeRelatedId = rel.relatedMemberId;
        let edgeType: "PARENT" | "SPOUSE" | "SIBLING" = "PARENT";

        if (rel.type === "PARENT") {
          // relatedMemberId is parent of created.id
          edgeMemberId = rel.relatedMemberId;
          edgeRelatedId = created.id;
          edgeType = "PARENT";
        } else if (rel.type === "CHILD") {
          // created.id is parent of relatedMemberId
          edgeMemberId = created.id;
          edgeRelatedId = rel.relatedMemberId;
          edgeType = "PARENT";
        } else {
          // Symmetric SPOUSE or SIBLING
          const [first, second] =
            created.id < rel.relatedMemberId
              ? [created.id, rel.relatedMemberId]
              : [rel.relatedMemberId, created.id];
          edgeMemberId = first;
          edgeRelatedId = second;
          edgeType = rel.type;
        }

        if (edgeType === "PARENT") {
          const wouldCycle = await this.relationshipRepository.wouldCreateParentCycle(
            dto.organizationId,
            edgeMemberId,
            edgeRelatedId,
          );
          if (wouldCycle) continue;
        }

        await this.relationshipRepository.create({
          id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rel-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          organizationId: dto.organizationId,
          memberId: edgeMemberId,
          relatedMemberId: edgeRelatedId,
          type: edgeType,
          nature: rel.nature || "BIOLOGICAL",
          notes: rel.notes,
        });
        createdRelationships.add(`${edgeMemberId}:${edgeRelatedId}:${edgeType}`);
      }
    } else if (assignedFamilyId && this.relationshipRepository) {
      // Automatic household kinship linking based on familyRole
      const familyMembers = (await this.memberRepository.findByFamilyId(assignedFamilyId)).filter(
        (m) => m.id !== created.id,
      );

      const head = familyMembers.find((m) => m.familyRole === "HEAD");
      const spouses = familyMembers.filter((m) => m.familyRole === "SPOUSE");

      if (dto.familyRole === "CHILD") {
        if (head) {
          const wouldCycle = await this.relationshipRepository.wouldCreateParentCycle(
            dto.organizationId,
            head.id,
            created.id,
          );
          if (!wouldCycle) {
            await this.relationshipRepository.create({
              id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rel-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              organizationId: dto.organizationId,
              memberId: head.id,
              relatedMemberId: created.id,
              type: "PARENT",
              nature: "BIOLOGICAL",
            });
          }
        }
        for (const spouse of spouses) {
          const wouldCycle = await this.relationshipRepository.wouldCreateParentCycle(
            dto.organizationId,
            spouse.id,
            created.id,
          );
          if (!wouldCycle) {
            await this.relationshipRepository.create({
              id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rel-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              organizationId: dto.organizationId,
              memberId: spouse.id,
              relatedMemberId: created.id,
              type: "PARENT",
              nature: "BIOLOGICAL",
            });
          }
        }
      } else if (dto.familyRole === "SPOUSE" && head) {
        const [first, second] = created.id < head.id ? [created.id, head.id] : [head.id, created.id];
        await this.relationshipRepository.create({
          id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rel-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          organizationId: dto.organizationId,
          memberId: first,
          relatedMemberId: second,
          type: "SPOUSE",
          nature: "BIOLOGICAL",
        });
      } else if (dto.familyRole === "HEAD") {
        for (const member of familyMembers) {
          if (member.familyRole === "CHILD") {
            const wouldCycle = await this.relationshipRepository.wouldCreateParentCycle(
              dto.organizationId,
              created.id,
              member.id,
            );
            if (!wouldCycle) {
              await this.relationshipRepository.create({
                id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rel-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                organizationId: dto.organizationId,
                memberId: created.id,
                relatedMemberId: member.id,
                type: "PARENT",
                nature: "BIOLOGICAL",
              });
            }
          } else if (member.familyRole === "SPOUSE") {
            const [first, second] = created.id < member.id ? [created.id, member.id] : [member.id, created.id];
            await this.relationshipRepository.create({
              id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rel-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              organizationId: dto.organizationId,
              memberId: first,
              relatedMemberId: second,
              type: "SPOUSE",
              nature: "BIOLOGICAL",
            });
          }
        }
      }
    }

    return created;
  }
}
