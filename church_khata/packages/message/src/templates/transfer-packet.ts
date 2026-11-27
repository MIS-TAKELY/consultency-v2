export interface TransferPacketPayload {
  transferId: string;
  member: {
    fullName: string;
    phone: string;
    dateOfBirth: string | null;
    baptismDate: string | null;
    membershipDurationYears: number;
  };
  sourceChurch: {
    tenantName: string;
    branchName: string;
    pastorName: string;
  };
  destinationChurch: {
    tenantName: string;
    branchName: string;
  };
  attestationText: string;
  financialClearanceStatus: "CLEARED" | "OUTSTANDING_PLEDGE_NOTED";
  issuedDateBs: string;
  issuedDateAd: string;
  digitalSignatureHash: string;
}

export function generateTransferCertificateText(packet: TransferPacketPayload): string {
  return `
======================================================
CHURCH RELOCATION & CLEARANCE CERTIFICATE
Certificate Ref: ${packet.transferId}
======================================================
This is to certify that ${packet.member.fullName} has been a member in good standing at
${packet.sourceChurch.tenantName} (${packet.sourceChurch.branchName}).

Pastoral Attestation:
"${packet.attestationText}"

Financial Standing: ${packet.financialClearanceStatus}
Date: ${packet.issuedDateBs} BS (${packet.issuedDateAd} AD)
Issuing Minister: Pastor ${packet.sourceChurch.pastorName}
Verification Code: ${packet.digitalSignatureHash}
======================================================
  `.trim();
}

