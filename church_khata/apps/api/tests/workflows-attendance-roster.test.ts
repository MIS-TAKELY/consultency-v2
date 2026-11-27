import { describe, expect, test } from "bun:test";
import { AttendanceRepository } from "../src/modules/attendance/repositories/attendance.repository";
import { RecordAttendanceService } from "../src/modules/attendance/services/record-attendance.service";
import { DutyRosterRepository } from "../src/modules/rosters/repositories/duty-roster.repository";
import { RequestRosterSwapService } from "../src/modules/rosters/services/request-roster-swap.service";
import { PastoralCareRepository } from "../src/modules/pastoral-care/repositories/pastoral-care.repository";
import { LogCareCaseService } from "../src/modules/pastoral-care/services/log-care-case.service";
import { ApprovalsRepository } from "../src/modules/approvals/repositories/approvals.repository";
import { ResolveApprovalService } from "../src/modules/approvals/services/resolve-approval.service";
import { MemberRepository } from "../src/modules/members/repositories/member.repository";
import { MemberPortalService } from "../src/modules/member-portal/services/member-portal.service";

describe("Workflows, Rosters, Attendance and Member Portal", () => {
  test("RecordAttendanceService verifies headcount breakdown and computes total", async () => {
    const repo = new AttendanceRepository();
    const service = new RecordAttendanceService(repo);

    const record = await service.execute({
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      serviceDate: "2026-11-21",
      serviceDateBs: "2083-08-06",
      serviceType: "Saturday Morning Worship",
      headcountMen: 80,
      headcountWomen: 110,
      headcountChildren: 45,
      headcountVisitors: 15,
    });

    expect(record.totalAttendance).toBe(250);
    expect(record.headcountMen + record.headcountWomen + record.headcountChildren + record.headcountVisitors).toBe(record.totalAttendance);
  });

  test("RequestRosterSwapService flags assignment as SWAP_REQUESTED with justification", async () => {
    const rosterRepo = new DutyRosterRepository();
    const service = new RequestRosterSwapService(rosterRepo);

    const result = await service.execute({
      rosterId: "ros-2",
      swapWithMemberName: "Priscilla Gurung",
      reason: "Family emergency travel to Pokhara",
    });

    expect(result.status).toBe("SWAP_REQUESTED");
    expect(result.swapWithMemberName).toBe("Priscilla Gurung");
    expect(result.swapReason).toContain("emergency");
  });

  test("LogCareCaseService logs visitation with urgency priority and follow-up", async () => {
    const careRepo = new PastoralCareRepository();
    const service = new LogCareCaseService(careRepo);

    const caseItem = await service.execute({
      organizationId: "default-tenant",
      branchId: "br-ktm-central",
      memberId: "mem-101",
      title: "Post-surgery home visitation",
      category: "VISITATION",
      priority: "HIGH",
      followUpDateBs: "2083-08-10",
      notes: "Elder recovering well, prayer requested.",
    });

    expect(caseItem.id).toBeDefined();
    expect(caseItem.priority).toBe("HIGH");
    expect(caseItem.status).toBe("OPEN");
  });

  test("ResolveApprovalService approves pending expenditure item", async () => {
    const apprRepo = new ApprovalsRepository();
    const service = new ResolveApprovalService(apprRepo);

    const resolved = await service.execute({
      approvalId: "appr-1",
      decision: "APPROVED",
      resolvedById: "pastor-samuel",
      notes: "Approved under quarterly sound & media maintenance budget.",
    });

    expect(resolved.status).toBe("APPROVED");
    expect(resolved.resolvedById).toBe("pastor-samuel");
  });

  test("MemberPortalService generates valid digital offering QR payload", async () => {
    const memberRepo = new MemberRepository();
    const rosterRepo = new DutyRosterRepository();
    const portal = new MemberPortalService(memberRepo, rosterRepo);

    const qr = portal.generateDigitalOfferingQr({
      amount: 5000,
      fundName: "Building Project Fund",
      method: "FONEPAY_QR",
    });

    expect(qr.amount).toBe(5000);
    expect(qr.expirySeconds).toBe(300);
    expect(qr.qrPayload).toContain("churchkhata://pay");
    expect(qr.qrPayload).toContain("Building%20Project%20Fund");
  });
});
