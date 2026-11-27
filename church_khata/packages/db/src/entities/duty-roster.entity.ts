export type RosterRole = "PREACHER" | "WORSHIP_LEADER" | "MUSICIAN" | "USHER" | "AV_MEDIA" | "WELCOME" | "CHILDREN_TEACHER";
export type RosterStatus = "ASSIGNED" | "SWAP_REQUESTED" | "CONFIRMED" | "DECLINED";

export class DutyRosterEntity {
  id: string = "";
  tenantId: string = "";
  branchId: string = "";
  serviceDate: Date = new Date();
  role: RosterRole = "USHER";
  assignedMemberId: string = "";
  status: RosterStatus = "ASSIGNED";
  swapWithMemberId: string | null = null;
  swapReason: string | null = null;
  notes: string | null = null;
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

