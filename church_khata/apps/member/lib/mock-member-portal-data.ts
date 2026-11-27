export interface MemberDutyItem {
  id: string;
  role: string;
  serviceName: string;
  dateBs: string;
  dateAd: string;
  status: string;
  swapWithMemberName?: string;
  swapReason?: string;
}

export interface MemberSession {
  id: string;
  name: string;
  fullName?: string;
  phone: string;
  memberCode: string;
  churchName: string;
  branchName: string;
  avatarUrl?: string;
  isHeadOfHousehold: boolean;
  duties: MemberDutyItem[];
  attendanceStreak?: number;
  consecutiveSundaysAttended?: number;
}

export interface MemberGivingItem {
  id: string;
  receiptNumber: string;
  dateBs: string;
  fundName: string;
  amount: number;
  paymentMethod: string;
}

export const mockMemberSession: MemberSession = {
  id: "mem-101",
  name: "Barnabas Gurung",
  fullName: "Barnabas Gurung",
  phone: "+977-9841238901",
  memberCode: "MEM-001",
  churchName: "Grace Community Fellowship Nepal",
  branchName: "Kathmandu Central Hall",
  isHeadOfHousehold: true,
  attendanceStreak: 8,
  consecutiveSundaysAttended: 8,
  duties: [
    {
      id: "duty-501",
      role: "Head Usher",
      serviceName: "Sunday Morning Main Service",
      dateBs: "2083-08-07",
      dateAd: "2026-11-22",
      status: "ASSIGNED",
    },
  ],
};

export const mockGivingHistory: MemberGivingItem[] = [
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
];

export function requestRosterSwap(
  dutyId: string,
  targetVolunteerName: string,
  reason: string
): { status: "PENDING_LEADERSHIP_APPROVAL"; swapWithMemberName: string; message: string } {
  return {
    status: "PENDING_LEADERSHIP_APPROVAL",
    swapWithMemberName: targetVolunteerName,
    message: `Swap request routed to Branch Head for approval: swap duty with ${targetVolunteerName}.`,
  };
}

export function initiateDigitalOffering(
  amount: number,
  fundName: string,
  method: "FONEPAY_QR" | "ESEWA" | "KHALTI"
): { qrPayload: string; amount: number; expirySeconds: number } {
  return {
    qrPayload: `churchkhata://pay?amount=${amount}&fund=${encodeURIComponent(fundName)}&method=${method}&ref=CK-OFFER-${Date.now()}`,
    amount,
    expirySeconds: 300,
  };
}
