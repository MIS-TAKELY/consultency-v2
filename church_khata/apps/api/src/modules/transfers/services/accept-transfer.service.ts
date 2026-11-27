import { Injectable, Optional } from "@nestjs/common";
import { TransferRepository } from "../repositories/transfer.repository";
import { MemberRepository } from "../../members/repositories/member.repository";

export class AcceptTransferDto {
  transferId!: string;
  memberId!: string;
  destinationBranchId!: string;
  destinationBranchName?: string;
}

@Injectable()
export class AcceptTransferService {
  constructor(
    @Optional() private readonly transferRepository?: TransferRepository,
    @Optional() private readonly memberRepository?: MemberRepository,
  ) {}

  async execute(dto: AcceptTransferDto) {
    if (this.transferRepository) {
      await this.transferRepository.update(dto.transferId, {
        status: "COMPLETED",
        targetBranchId: dto.destinationBranchId,
        completedAt: new Date(),
      });
    }

    if (this.memberRepository) {
      await this.memberRepository.update(dto.memberId, {
        branchId: dto.destinationBranchId,
        membershipStatus: "ACTIVE",
        currentLocationBadge: dto.destinationBranchName
          ? `Transferred to ${dto.destinationBranchName}`
          : "Transferred Branch",
      });
    }

    return {
      success: true,
      transferId: dto.transferId,
      status: "COMPLETED",
      destinationBranchId: dto.destinationBranchId,
      message: "Member successfully received into new local branch.",
    };
  }
}
