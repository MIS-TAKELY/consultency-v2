import { describe, expect, test } from "bun:test";
import {
  mockMembers,
  getMemberFamilyTree,
  processTransferClearance,
  mockAttendanceRecords,
  mockDutyRosters,
} from "../lib/mock-members-data";

describe("Members, Family Trees and Transfer Engine", () => {
  test("mock members include diverse lifecycle statuses", () => {
    const statuses = mockMembers.map(m => m.membershipStatus);
    expect(statuses).toContain("ACTIVE");
    expect(statuses).toContain("TRANSFERRED_OUT");
  });

  test("relocated member retains family relation with current location badge", () => {
    // Member mem-101 (Father) has son mem-103 who relocated to Pokhara Branch
    const tree = getMemberFamilyTree("mem-101");
    expect(tree.relations.length).toBeGreaterThan(0);
    const relocatedChild = tree.relations.find(r => r.locationBadge);
    expect(relocatedChild).toBeDefined();
    expect(relocatedChild?.locationBadge).toContain("Pokhara Branch");
  });

  test("transfer clearance validates financial and pastoral status", () => {
    const result = processTransferClearance(
      "mem-102",
      "br-ktm-central",
      "br-pokhara",
      "Full pastoral endorsement and financial dues cleared"
    );
    expect(result.status).toBe("CLEARED");
    expect(result.clearanceCertificateUrl).toBeDefined();
    expect(result.certificateText).toContain("RELOCATION & CLEARANCE CERTIFICATE");
  });

  test("transfer clearance flags outstanding liabilities when financialCleared is false", () => {
    const result = processTransferClearance(
      "mem-103",
      "br-ktm-central",
      "br-pokhara",
      "Pastoral transfer note",
      false
    );
    expect(result.status).toBe("OUTSTANDING_PLEDGE_NOTED");
    expect(result.certificateText).toContain("Financial Standing: OUTSTANDING_PLEDGE_NOTED");
  });

  test("attendance records capture headcounts for men, women, children, and visitors", () => {
    expect(mockAttendanceRecords.length).toBeGreaterThan(0);
    const att = mockAttendanceRecords[0];
    expect(att.headcountMen + att.headcountWomen + att.headcountChildren + att.headcountVisitors).toBe(att.totalAttendance);
  });

  test("duty roster supports swap requests between volunteers", () => {
    expect(mockDutyRosters.length).toBeGreaterThan(0);
    const swapItem = mockDutyRosters.find(r => r.status === "SWAP_REQUESTED");
    expect(swapItem).toBeDefined();
    expect(swapItem?.swapReason).toBeDefined();
  });
});

