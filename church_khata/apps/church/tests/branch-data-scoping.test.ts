import { describe, it, expect, beforeEach } from "bun:test";
import {
  getBranchMembers,
  getBranchAttendance,
  mockMembers,
} from "../lib/mock-members-data";
import {
  getBranchStudies,
  getBranchEvents,
  getBranchSetlists,
  getBranchSermons,
} from "../lib/mock-ministry-data";
import {
  updateBranchPolicy,
  resetBranchPolicies,
} from "../lib/branch-visibility-store";

describe("Branch Data Scoping Suite", () => {
  beforeEach(() => {
    resetBranchPolicies();
  });
  it("getBranchMembers filters strictly by branchId for BRANCH_HEAD", () => {
    const ktmMembers = getBranchMembers("br-ktm-central", "BRANCH_HEAD");
    expect(ktmMembers.length).toBeGreaterThan(0);
    expect(ktmMembers.every((m) => m.branchId === "br-ktm-central")).toBe(true);

    // Ensure member from Pokhara (Timothy Gurung) is NOT in ktmMembers
    const hasPokhara = ktmMembers.some((m) => m.branchId === "br-pokhara");
    expect(hasPokhara).toBe(false);
  });

  it("getBranchMembers prevents BRANCH_HEAD from fetching ALL branches", () => {
    // If a branch head passes "ALL", it must be sanitized/restricted to br-ktm-central
    const members = getBranchMembers("ALL", "BRANCH_HEAD");
    expect(members.every((m) => m.branchId === "br-ktm-central")).toBe(true);
  });

  it("getBranchMembers returns all network members when requested by CHURCH_HEAD", () => {
    updateBranchPolicy("br-ktm-central", { shareMembers: true });
    updateBranchPolicy("br-lalitpur", { shareMembers: true });
    updateBranchPolicy("br-pokhara", { shareMembers: true });
    updateBranchPolicy("br-bhaktapur", { shareMembers: true });
    const allMembers = getBranchMembers("ALL", "CHURCH_HEAD");
    expect(allMembers.length).toBe(mockMembers.length);
    expect(allMembers.some((m) => m.branchId === "br-pokhara")).toBe(true);
  });

  it("getBranchStudies scopes Bible study groups strictly to branch", () => {
    const ktmStudies = getBranchStudies("br-ktm-central");
    expect(ktmStudies.length).toBeGreaterThan(0);
    expect(ktmStudies.every((s) => s.branchId === "br-ktm-central")).toBe(true);

    const lalitpurStudies = getBranchStudies("br-lalitpur");
    expect(lalitpurStudies.every((s) => s.branchId === "br-lalitpur")).toBe(true);
  });

  it("getBranchEvents scopes events to branch or global ALL", () => {
    const events = getBranchEvents("br-ktm-central");
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((e) => e.branchId === "br-ktm-central" || e.branchId === "ALL")).toBe(true);
  });

  it("getBranchSetlists and getBranchSermons return branch-specific plans", () => {
    const setlists = getBranchSetlists("br-ktm-central");
    expect(setlists.every((s) => s.branchId === "br-ktm-central" || !s.branchId)).toBe(true);

    const sermons = getBranchSermons("br-ktm-central");
    expect(sermons.every((s) => s.branchId === "br-ktm-central" || !s.branchId)).toBe(true);
  });
});

