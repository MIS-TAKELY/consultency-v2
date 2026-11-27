import { Injectable, Optional } from "@nestjs/common";
import { generateTransferCertificateText } from "@church-khata/message";
import { TransferRepository } from "../repositories/transfer.repository";
import { createHash } from "crypto";

export class ClearTransferDto {
  transferId!: string;
  financialCleared!: boolean;
  attestationText!: string;
  pastorName?: string;
  outstandingNote?: string;
}

@Injectable()
export class ClearTransferService {
  constructor(
    @Optional() private readonly transferRepository?: TransferRepository,
  ) {}

  async execute(dto: ClearTransferDto) {
    const status = dto.financialCleared ? "CLEARED" : "OUTSTANDING_PLEDGE_NOTED";
    const payload = `${dto.transferId}:${status}:${Date.now()}`;
    const digitalSignatureHash = `SHA256:${createHash("sha256").update(payload).digest("hex")}`;

    const certText = generateTransferCertificateText({
      transferId: dto.transferId,
      member: {
        fullName: "Timothy Gurung",
        phone: "+977-9860112233",
        dateOfBirth: "2000-06-15",
        baptismDate: "2016-04-02",
        membershipDurationYears: 8,
      },
      sourceChurch: {
        tenantName: "Grace Community Fellowship Nepal",
        branchName: "Kathmandu Central Hall",
        pastorName: dto.pastorName || "Samuel Thapa",
      },
      destinationChurch: {
        tenantName: "Grace Community Fellowship Nepal",
        branchName: "Pokhara Lakeside Branch",
      },
      attestationText: dto.attestationText,
      financialClearanceStatus: status,
      issuedDateBs: "2083-08-05",
      issuedDateAd: "2026-11-20",
      digitalSignatureHash,
    });

    if (this.transferRepository) {
      await this.transferRepository.update(dto.transferId, {
        status,
        financialCleared: dto.financialCleared,
        pastoralAttestation: dto.attestationText,
        outstandingLiabilityNote: dto.outstandingNote,
        digitalSignatureHash,
        clearanceCertificateUrl: `/certificates/${dto.transferId}.pdf`,
      });
    }

    return {
      success: true,
      transferId: dto.transferId,
      status,
      digitalSignatureHash,
      clearanceCertificateUrl: `/certificates/${dto.transferId}.pdf`,
      certificateText: certText,
    };
  }
}
