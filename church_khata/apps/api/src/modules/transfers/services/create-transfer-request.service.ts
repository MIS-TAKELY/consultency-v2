import { Injectable, Optional } from "@nestjs/common";
import { generateTransferCertificateText } from "@church-khata/message";
import { TransferRepository } from "../repositories/transfer.repository";
import { createHash } from "crypto";

export class CreateTransferRequestDto {
  memberId!: string;
  sourceTenantId!: string;
  sourceBranchId!: string;
  destinationTenantId!: string;
  destinationBranchId?: string;
  destinationBranchName?: string;
  reason!: string;
  attestationNote?: string;
  financialCleared?: boolean;
  memberFullName?: string;
  memberPhone?: string;
  status?: string;
}

@Injectable()
export class CreateTransferRequestService {
  constructor(
    @Optional() private readonly transferRepository?: TransferRepository,
  ) {}

  async execute(dto: CreateTransferRequestDto) {
    const transferId = `TR-${Date.now()}`;
    const financialCleared = dto.financialCleared !== false;
    const clearanceStatus = (dto.status as any) || (financialCleared
      ? "CLEARED"
      : "OUTSTANDING_PLEDGE_NOTED");

    const payloadSeed = `${transferId}:${dto.memberId}:${clearanceStatus}:${Date.now()}`;
    const digitalSignatureHash = `SHA256:${createHash("sha256").update(payloadSeed).digest("hex")}`;

    const certText = generateTransferCertificateText({
      transferId,
      member: {
        fullName: dto.memberFullName || "Timothy Gurung",
        phone: dto.memberPhone || "+977-9860112233",
        dateOfBirth: "2000-06-15",
        baptismDate: "2016-04-02",
        membershipDurationYears: 8,
      },
      sourceChurch: {
        tenantName: "Grace Community Fellowship Nepal",
        branchName: "Kathmandu Central Hall",
        pastorName: "Samuel Thapa",
      },
      destinationChurch: {
        tenantName: "Grace Community Fellowship Nepal",
        branchName: dto.destinationBranchName || "Pokhara Lakeside Branch",
      },
      attestationText:
        dto.attestationNote ||
        "Member in good standing with full pastoral attestation.",
      financialClearanceStatus: clearanceStatus,
      issuedDateBs: "2083-08-05",
      issuedDateAd: "2026-11-20",
      digitalSignatureHash,
    });

    if (this.transferRepository) {
      await this.transferRepository.create({
        id: transferId,
        organizationId: dto.sourceTenantId,
        memberId: dto.memberId,
        sourceBranchId: dto.sourceBranchId,
        targetBranchId: dto.destinationBranchId,
        reason: dto.reason,
        status: clearanceStatus,
        financialCleared,
        pastoralAttestation: dto.attestationNote,
        digitalSignatureHash,
        clearanceCertificateUrl: `/certificates/${transferId}.pdf`,
        effectiveDateBs: "2083-08-05",
      });
    }

    return {
      success: true,
      transferId,
      status: clearanceStatus,
      certificateText: certText,
      digitalSignatureHash,
    };
  }
}
