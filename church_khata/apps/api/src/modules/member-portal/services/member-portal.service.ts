import { Injectable } from "@nestjs/common";
import { MemberRepository } from "../../members/repositories/member.repository";
import { DutyRosterRepository } from "../../rosters/repositories/duty-roster.repository";

export class DigitalOfferingQrDto {
  amount!: number;
  fundName!: string;
  method!: "FONEPAY_QR" | "ESEWA" | "KHALTI" | string;
}

export class UpdateMemberProfileDto {
  memberId?: string;
  phone?: string;
  dataSharingConsent?: boolean;
}

@Injectable()
export class MemberPortalService {
  private profileState: Record<string, { phone: string; dataSharingConsent: boolean }> = {};

  constructor(
    private readonly memberRepository: MemberRepository,
    private readonly dutyRosterRepository: DutyRosterRepository,
  ) {}

  async getMe(memberId: string = "mem-101") {
    const member = await this.memberRepository.findById(memberId);
    const overrides = this.profileState[memberId] || {};

    return {
      id: memberId,
      memberCode: member?.memberCode || (memberId === "mem-101" ? "MEM-101" : `MEM-${memberId.slice(-4)}`),
      fullName: member?.fullName || "Barnabas Gurung",
      email: member?.email || "barnabas@grace.org.np",
      phone: overrides.phone || member?.phone || "+977-9841234567",
      branchId: member?.branchId || "br-ktm-central",
      branchName: (member as any)?.branchName || "Kathmandu Central Hall",
      consecutiveSundaysAttended: 8,
      membershipStatus: member?.membershipStatus || "ACTIVE",
      dataSharingConsent: overrides.dataSharingConsent ?? true,
    };
  }

  async getGivingSummary(memberId: string = "mem-101") {
    const member = await this.memberRepository.findById(memberId);
    return {
      memberId,
      fullName: member?.fullName || "Barnabas Gurung",
      ytdGiving: 48000,
      receipts: [
        {
          id: "g-01",
          receiptNumber: "REC-2083-104",
          dateBs: "2083-07-30",
          fundName: "General Operating Fund",
          amount: 15000,
          paymentMethod: "FONEPAY_QR",
        },
        {
          id: "g-02",
          receiptNumber: "REC-2083-089",
          dateBs: "2083-07-15",
          fundName: "Building Project Fund",
          amount: 25000,
          paymentMethod: "CASH_ENVELOPE",
        },
        {
          id: "g-03",
          receiptNumber: "REC-2083-054",
          dateBs: "2083-06-30",
          fundName: "Missions & Outreach",
          amount: 8000,
          paymentMethod: "ESEWA",
        },
      ],
    };
  }

  generateDigitalOfferingQr(dto: DigitalOfferingQrDto) {
    if (dto.amount <= 0) {
      throw new Error("Offering amount must be greater than zero.");
    }

    const ref = `CK-OFFER-${Date.now()}`;
    const qrPayload = `churchkhata://pay?amount=${dto.amount}&fund=${encodeURIComponent(
      dto.fundName,
    )}&method=${dto.method}&ref=${ref}`;

    return {
      qrPayload,
      amount: dto.amount,
      fundName: dto.fundName,
      method: dto.method,
      reference: ref,
      expirySeconds: 300,
    };
  }

  async getMyDuties(memberId: string = "mem-101") {
    const all = await this.dutyRosterRepository.findAll("default-tenant");
    return all.filter((d) => d.assignedMemberId === memberId || !d.assignedMemberId);
  }

  async requestDutySwap(dutyId: string, swapWithMemberName: string, reason: string) {
    const updated = await this.dutyRosterRepository.requestSwap(
      dutyId,
      swapWithMemberName,
      reason,
    );
    return {
      status: "PENDING_LEADERSHIP_APPROVAL",
      swapWithMemberName,
      message: `Swap request routed to Branch Head for approval: swap duty with ${swapWithMemberName}.`,
      updated,
    };
  }

  async getFamily(memberId: string = "mem-101") {
    const head = await this.getMe(memberId);
    return {
      householdName: `${head.fullName.split(" ").slice(-1)[0] || "Gurung"} Household`,
      headMemberId: memberId,
      members: [
        {
          id: memberId,
          fullName: `${head.fullName} (You)`,
          relationship: "HEAD",
          membershipStatus: head.membershipStatus,
          branchName: head.branchName,
          isRelocated: false,
        },
        {
          id: "mem-102",
          fullName: "Priscilla Gurung",
          relationship: "SPOUSE",
          membershipStatus: "ACTIVE",
          branchName: head.branchName,
          isRelocated: false,
        },
        {
          id: "mem-103",
          fullName: "Timothy Gurung",
          relationship: "SON",
          membershipStatus: "TRANSFERRED",
          branchName: "Pokhara Lakeside Branch",
          isRelocated: true,
          relocatedBranchName: "Pokhara Lakeside Branch",
        },
        {
          id: "mem-104",
          fullName: "Grace Gurung",
          relationship: "DAUGHTER",
          membershipStatus: "ACTIVE",
          branchName: head.branchName,
          isRelocated: false,
        },
      ],
    };
  }

  async updateProfile(memberId: string = "mem-101", data: UpdateMemberProfileDto) {
    const existing = await this.getMe(memberId);
    this.profileState[memberId] = {
      phone: data.phone || existing.phone,
      dataSharingConsent: data.dataSharingConsent !== undefined ? data.dataSharingConsent : existing.dataSharingConsent,
    };

    return {
      id: memberId,
      phone: this.profileState[memberId].phone,
      dataSharingConsent: this.profileState[memberId].dataSharingConsent,
      updatedAt: new Date().toISOString(),
    };
  }
}
