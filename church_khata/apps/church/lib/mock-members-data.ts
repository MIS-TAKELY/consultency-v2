import { generateTransferCertificateText } from "@church-khata/message";
import { getBranchPolicy } from "./branch-visibility-store";

export interface ChurchMember {
  id: string;
  memberCode: string;
  firstName: string;
  lastName: string;
  fullName?: string;
  phone: string;
  email?: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  dateOfBirth: string;
  baptismDate?: string;
  baptismStatus?: boolean;
  maritalStatus?: "SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED";
  profession?: string;
  professionOther?: string;
  address?: {
    province?: string;
    district?: string;
    municipality?: string;
    ward?: string;
    street?: string;
  };
  familyId?: string;
  familyRole?: "HEAD" | "SPOUSE" | "CHILD" | "PARENT" | "SIBLING" | "RELATIVE" | "OTHER";
  householdName: string;
  isHeadOfHousehold: boolean;
  membershipStatus: "ACTIVE" | "PROSPECTIVE" | "TRANSFERRED_OUT" | "DECEASED";
  branchId: string;
  branchName: string;
  currentLocationBadge?: string;
  ytdGiving: number;
}

export interface MockFamily {
  id: string;
  name: string;
  address?: {
    province?: string;
    district?: string;
    municipality?: string;
    ward?: string;
    street?: string;
  };
  notes?: string;
  memberCount: number;
}

export interface FamilyRelationView {
  id: string;
  fullName: string;
  relationType: "SPOUSE" | "PARENT" | "CHILD" | "SIBLING";
  membershipStatus: string;
  branchName: string;
  locationBadge?: string;
  phone: string;
}

export interface AttendanceRecord {
  id: string;
  serviceName: string;
  serviceDateAd: string;
  dateBs: string;
  headcountMen: number;
  headcountWomen: number;
  headcountChildren: number;
  headcountVisitors: number;
  totalAttendance: number;
  branchId?: string;
}

export interface DutyRosterItem {
  id: string;
  serviceDateAd: string;
  serviceDateBs: string;
  serviceName: string;
  role: "PREACHER" | "WORSHIP_LEADER" | "MUSICIAN" | "USHER" | "AV_MEDIA" | "WELCOME";
  assignedMemberName: string;
  status: "CONFIRMED" | "SWAP_REQUESTED" | "ASSIGNED";
  swapWithMemberName?: string;
  swapReason?: string;
}

export const mockFamilies: MockFamily[] = [
  {
    id: "fam-gurung",
    name: "Gurung Family",
    address: {
      province: "Bagmati",
      district: "Kathmandu",
      municipality: "Kathmandu Metro",
      ward: "3",
      street: "Maharajgunj Marg",
    },
    notes: "Central Hall founding household",
    memberCount: 5,
  },
  {
    id: "fam-shrestha",
    name: "Shrestha Family",
    address: {
      province: "Bagmati",
      district: "Lalitpur",
      municipality: "Lalitpur Metro",
      ward: "2",
      street: "Pulchowk Road",
    },
    notes: "Prospective transfer family",
    memberCount: 1,
  },
];

export const mockRelationships = [
  {
    id: "rel-0a",
    memberId: "mem-100",
    relatedMemberId: "mem-99",
    type: "SPOUSE" as const,
    nature: "BIOLOGICAL" as const,
  },
  {
    id: "rel-0b",
    memberId: "mem-100",
    relatedMemberId: "mem-101",
    type: "PARENT" as const,
    nature: "BIOLOGICAL" as const,
  },
  {
    id: "rel-0c",
    memberId: "mem-99",
    relatedMemberId: "mem-101",
    type: "PARENT" as const,
    nature: "BIOLOGICAL" as const,
  },
  {
    id: "rel-1",
    memberId: "mem-101",
    relatedMemberId: "mem-102",
    type: "SPOUSE" as const,
    nature: "BIOLOGICAL" as const,
  },
  {
    id: "rel-2",
    memberId: "mem-101",
    relatedMemberId: "mem-103",
    type: "PARENT" as const,
    nature: "BIOLOGICAL" as const,
  },
  {
    id: "rel-3",
    memberId: "mem-102",
    relatedMemberId: "mem-103",
    type: "PARENT" as const,
    nature: "BIOLOGICAL" as const,
  },
  {
    id: "rel-4",
    memberId: "mem-101",
    relatedMemberId: "mem-104",
    type: "PARENT" as const,
    nature: "BIOLOGICAL" as const,
  },
  {
    id: "rel-5",
    memberId: "mem-102",
    relatedMemberId: "mem-104",
    type: "PARENT" as const,
    nature: "BIOLOGICAL" as const,
  },
];

export const mockMembers: ChurchMember[] = [
  {
    id: "mem-100",
    memberCode: "MEM-000",
    firstName: "Silas",
    lastName: "Gurung",
    fullName: "Silas Gurung",
    phone: "+977-9841000001",
    gender: "MALE",
    dateOfBirth: "1948-02-14",
    baptismDate: "1975-04-10",
    familyId: "fam-gurung",
    familyRole: "PARENT",
    householdName: "Gurung Family",
    isHeadOfHousehold: false,
    membershipStatus: "ACTIVE",
    branchId: "br-ktm-central",
    branchName: "Kathmandu Central Hall",
    ytdGiving: 15000,
  },
  {
    id: "mem-99",
    memberCode: "MEM-000B",
    firstName: "Rebecca",
    lastName: "Gurung",
    fullName: "Rebecca Gurung",
    phone: "+977-9841000002",
    gender: "FEMALE",
    dateOfBirth: "1952-08-20",
    baptismDate: "1975-04-10",
    familyId: "fam-gurung",
    familyRole: "PARENT",
    householdName: "Gurung Family",
    isHeadOfHousehold: false,
    membershipStatus: "ACTIVE",
    branchId: "br-ktm-central",
    branchName: "Kathmandu Central Hall",
    ytdGiving: 12000,
  },
  {
    id: "mem-101",
    memberCode: "MEM-001",
    firstName: "Barnabas",
    lastName: "Gurung",
    fullName: "Barnabas Gurung",
    phone: "+977-9841238901",
    email: "barnabas.g@gmail.com",
    gender: "MALE",
    dateOfBirth: "1972-04-12",
    baptismDate: "1994-08-15",
    familyId: "fam-gurung",
    familyRole: "HEAD",
    householdName: "Gurung Family",
    isHeadOfHousehold: true,
    membershipStatus: "ACTIVE",
    branchId: "br-ktm-central",
    branchName: "Kathmandu Central Hall",
    ytdGiving: 78000,
  },
  {
    id: "mem-102",
    memberCode: "MEM-002",
    firstName: "Priscilla",
    lastName: "Gurung",
    fullName: "Priscilla Gurung",
    phone: "+977-9841238902",
    gender: "FEMALE",
    dateOfBirth: "1976-11-20",
    baptismDate: "1995-02-10",
    familyId: "fam-gurung",
    familyRole: "SPOUSE",
    householdName: "Gurung Family",
    isHeadOfHousehold: false,
    membershipStatus: "ACTIVE",
    branchId: "br-ktm-central",
    branchName: "Kathmandu Central Hall",
    ytdGiving: 24000,
  },
  {
    id: "mem-103",
    memberCode: "MEM-003",
    firstName: "Timothy",
    lastName: "Gurung",
    fullName: "Timothy Gurung",
    phone: "+977-9860112233",
    gender: "MALE",
    dateOfBirth: "2000-06-15",
    baptismDate: "2016-04-02",
    familyId: "fam-gurung",
    familyRole: "CHILD",
    householdName: "Gurung Family",
    isHeadOfHousehold: false,
    membershipStatus: "TRANSFERRED_OUT",
    branchId: "br-pokhara",
    branchName: "Pokhara Lakeside Branch",
    currentLocationBadge: "Currently at Pokhara Branch (College Transfer)",
    ytdGiving: 12000,
  },
  {
    id: "mem-104",
    memberCode: "MEM-004",
    firstName: "Grace",
    lastName: "Gurung",
    fullName: "Grace Gurung",
    phone: "+977-9841998877",
    gender: "FEMALE",
    dateOfBirth: "2004-09-08",
    baptismDate: "2020-12-25",
    familyId: "fam-gurung",
    familyRole: "CHILD",
    householdName: "Gurung Family",
    isHeadOfHousehold: false,
    membershipStatus: "ACTIVE",
    branchId: "br-ktm-central",
    branchName: "Kathmandu Central Hall",
    ytdGiving: 6500,
  },
  {
    id: "mem-105",
    memberCode: "MEM-005",
    firstName: "Joseph",
    lastName: "Shrestha",
    fullName: "Joseph Shrestha",
    phone: "+977-9801987654",
    gender: "MALE",
    dateOfBirth: "1985-03-24",
    familyId: "fam-shrestha",
    familyRole: "HEAD",
    householdName: "Shrestha Family",
    isHeadOfHousehold: true,
    membershipStatus: "PROSPECTIVE",
    branchId: "br-ktm-central",
    branchName: "Kathmandu Central Hall",
    ytdGiving: 4500,
  },
  {
    id: "mem-106",
    memberCode: "MEM-006",
    firstName: "Timothy",
    lastName: "Rai",
    fullName: "Timothy Rai",
    phone: "+977-9811223344",
    gender: "MALE",
    dateOfBirth: "1990-05-15",
    householdName: "Rai Household",
    isHeadOfHousehold: true,
    membershipStatus: "ACTIVE",
    branchId: "br-lalitpur",
    branchName: "Lalitpur Grace Fellowship",
    ytdGiving: 18000,
  },
  {
    id: "mem-107",
    memberCode: "MEM-007",
    firstName: "Sarah",
    lastName: "Pradhan",
    fullName: "Sarah Pradhan",
    phone: "+977-9822334455",
    gender: "FEMALE",
    dateOfBirth: "1994-11-20",
    householdName: "Pradhan Household",
    isHeadOfHousehold: true,
    membershipStatus: "ACTIVE",
    branchId: "br-lalitpur",
    branchName: "Lalitpur Grace Fellowship",
    ytdGiving: 22000,
  },
  {
    id: "mem-108",
    memberCode: "MEM-008",
    firstName: "Esther",
    lastName: "Magar",
    fullName: "Esther Magar",
    phone: "+977-9833445566",
    gender: "FEMALE",
    dateOfBirth: "1998-09-10",
    householdName: "Magar Household",
    isHeadOfHousehold: true,
    membershipStatus: "ACTIVE",
    branchId: "br-bhaktapur",
    branchName: "Bhaktapur Outreach Center",
    ytdGiving: 8000,
  },
];

export function getMemberFamilyTree(memberId: string): {
  head: ChurchMember;
  relations: FamilyRelationView[];
  family?: MockFamily | null;
  householdMembers?: ChurchMember[];
  allMembers?: ChurchMember[];
  relationships?: typeof mockRelationships;
} {
  const member = mockMembers.find((m) => m.id === memberId) || mockMembers[2]; // Defaults to Barnabas Gurung
  const fam = mockFamilies.find((f) => f.name.toLowerCase().includes("gurung")) || mockFamilies[0];
  const household = mockMembers.filter((m) => m.householdName === member.householdName);

  // Backwards-compatible relations array
  const relations: FamilyRelationView[] = [
    {
      id: "rel-1",
      fullName: "Priscilla Gurung",
      relationType: "SPOUSE",
      membershipStatus: "ACTIVE",
      branchName: "Kathmandu Central Hall",
      phone: "+977-9841238902",
    },
    {
      id: "rel-2",
      fullName: "Timothy Gurung",
      relationType: "CHILD",
      membershipStatus: "TRANSFERRED_OUT",
      branchName: "Pokhara Lakeside Branch",
      locationBadge: "Currently at Pokhara Branch (College Transfer)",
      phone: "+977-9860112233",
    },
    {
      id: "rel-3",
      fullName: "Grace Gurung",
      relationType: "CHILD",
      membershipStatus: "ACTIVE",
      branchName: "Kathmandu Central Hall",
      phone: "+977-9841998877",
    },
    {
      id: "rel-0b",
      fullName: "Silas Gurung",
      relationType: "PARENT",
      membershipStatus: "ACTIVE",
      branchName: "Kathmandu Central Hall",
      phone: "+977-9841000001",
    },
    {
      id: "rel-0c",
      fullName: "Rebecca Gurung",
      relationType: "PARENT",
      membershipStatus: "ACTIVE",
      branchName: "Kathmandu Central Hall",
      phone: "+977-9841000002",
    },
  ];

  return {
    head: member,
    relations,
    family: fam,
    householdMembers: household,
    allMembers: mockMembers,
    relationships: mockRelationships,
  };
}

export function processTransferClearance(
  memberId: string,
  sourceBranchId: string,
  destinationBranchId: string,
  attestationNote: string,
  financialCleared: boolean = true
): {
  status: "CLEARED" | "OUTSTANDING_PLEDGE_NOTED";
  clearanceCertificateUrl: string;
  certificateText: string;
} {
  const member = mockMembers.find((m) => m.id === memberId) || mockMembers[0];

  const packet = {
    transferId: `TC-${Date.now().toString().slice(-6)}`,
    member: {
      fullName: `${member.firstName} ${member.lastName}`,
      phone: member.phone,
      dateOfBirth: member.dateOfBirth,
      baptismDate: member.baptismDate || null,
      membershipDurationYears: 8,
    },
    sourceChurch: {
      tenantName: "Grace Community Fellowship Nepal",
      branchName: "Kathmandu Central Hall",
      pastorName: "Samuel Thapa",
    },
    destinationChurch: {
      tenantName: "Grace Community Fellowship Nepal",
      branchName: "Pokhara Lakeside Branch",
    },
    attestationText: attestationNote,
    financialClearanceStatus: (financialCleared ? "CLEARED" : "OUTSTANDING_PLEDGE_NOTED") as "CLEARED" | "OUTSTANDING_PLEDGE_NOTED",
    issuedDateBs: "2083-08-05",
    issuedDateAd: "2026-11-20",
    digitalSignatureHash: "SHA256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  };

  const certificateText = generateTransferCertificateText(packet);

  return {
    status: financialCleared ? "CLEARED" : "OUTSTANDING_PLEDGE_NOTED",
    clearanceCertificateUrl: `/certificates/${packet.transferId}.pdf`,
    certificateText,
  };
}

export const mockAttendanceRecords: AttendanceRecord[] = [
  {
    id: "att-01",
    serviceName: "Sunday Morning Main Service",
    serviceDateAd: "2026-11-15",
    dateBs: "2083-07-30",
    headcountMen: 154,
    headcountWomen: 168,
    headcountChildren: 42,
    headcountVisitors: 20,
    totalAttendance: 384,
  },
  {
    id: "att-02",
    serviceName: "Saturday Youth Fellowship",
    serviceDateAd: "2026-11-14",
    dateBs: "2083-07-29",
    headcountMen: 42,
    headcountWomen: 46,
    headcountChildren: 0,
    headcountVisitors: 8,
    totalAttendance: 96,
  },
];

export const mockDutyRosters: DutyRosterItem[] = [
  {
    id: "ros-01",
    serviceDateAd: "2026-11-22",
    serviceDateBs: "2083-08-07",
    serviceName: "Sunday Morning Service",
    role: "WORSHIP_LEADER",
    assignedMemberName: "Brother Daniel Tamang",
    status: "CONFIRMED",
  },
  {
    id: "ros-02",
    serviceDateAd: "2026-11-22",
    serviceDateBs: "2083-08-07",
    serviceName: "Sunday Morning Service",
    role: "USHER",
    assignedMemberName: "Deacon Mark Gurung",
    status: "SWAP_REQUESTED",
    swapWithMemberName: "Elder Silas Shrestha",
    swapReason: "Family wedding out of valley",
  },
  {
    id: "ros-03",
    serviceDateAd: "2026-11-22",
    serviceDateBs: "2083-08-07",
    serviceName: "Sunday Morning Service",
    role: "AV_MEDIA",
    assignedMemberName: "Grace Gurung",
    status: "CONFIRMED",
  },
];

export const SATELLITE_BRANCH_IDS = [
  "br-lalitpur",
  "br-bhaktapur",
  "br-pok-lake",
  "br-pokhara",
];

export function isMemberInActiveBranch(
  memberBranchId: string | undefined | null,
  activeBranchId: string = "br-ktm-central",
  role: string = "BRANCH_HEAD"
): boolean {
  if (role === "CHURCH_HEAD" && activeBranchId === "ALL") {
    return true;
  }
  const effectiveTarget =
    role === "BRANCH_HEAD" && activeBranchId === "ALL" ? "br-ktm-central" : activeBranchId;

  if (!memberBranchId) {
    return effectiveTarget === "br-ktm-central";
  }
  if (memberBranchId === effectiveTarget) {
    return true;
  }
  if (effectiveTarget === "br-ktm-central") {
    // If target is Central/Main branch, accept primary database branch UUIDs or any record not explicitly quarantined to satellite branches
    return !SATELLITE_BRANCH_IDS.includes(memberBranchId);
  }
  return false;
}

export function getBranchMembers(
  branchId: string = "br-ktm-central",
  role: string = "BRANCH_HEAD"
): ChurchMember[] {
  return mockMembers.filter((m) => {
    if (!isMemberInActiveBranch(m.branchId, branchId, role)) {
      return false;
    }
    if (role === "CHURCH_HEAD" && m.branchId) {
      try {
        const policy = getBranchPolicy(m.branchId);
        if (policy?.headChurch?.shareMembers === false) {
          return false;
        }
      } catch {}
    }
    return true;
  });
}

export function getBranchAttendance(
  branchId: string = "br-ktm-central",
  role: string = "BRANCH_HEAD"
): AttendanceRecord[] {
  return mockAttendanceRecords.filter((r) => {
    if (!isMemberInActiveBranch(r.branchId, branchId, role)) {
      return false;
    }
    if (role === "CHURCH_HEAD" && r.branchId) {
      try {
        const policy = getBranchPolicy(r.branchId);
        if (policy?.headChurch?.shareAttendance === false) {
          return false;
        }
      } catch {}
    }
    return true;
  });
}


