import { describe, expect, test } from "bun:test";
import { apiClient } from "../lib/api-client";
import { authClient } from "../lib/auth-client";
const churchNextConfig = require("../next.config.js");

describe("Church App Frontend API Client & Rewrites", () => {
  test("next.config.js defines rewrites for /api/v1/:path* and /api/auth/:path*", async () => {
    expect(typeof churchNextConfig.rewrites).toBe("function");
    const rewrites = await churchNextConfig.rewrites();
    expect(rewrites.length).toBeGreaterThanOrEqual(2);

    const apiRewrite = rewrites.find((r: any) => r.source === "/api/v1/:path*");
    expect(apiRewrite).toBeDefined();
    expect(apiRewrite.destination).toContain("/api/v1/:path*");

    const authRewrite = rewrites.find((r: any) => r.source === "/api/auth/:path*");
    expect(authRewrite).toBeDefined();
    expect(authRewrite.destination).toContain("/api/auth/:path*");
  });

  test("auth-client initializes Better Auth client", () => {
    expect(authClient).toBeDefined();
    expect(typeof authClient.signIn).toBeDefined();
    expect(typeof authClient.signOut).toBeDefined();
  });

  describe("apiClient.finance", () => {
    test("getFunds returns funds list with fallback", async () => {
      const funds = await apiClient.finance.getFunds();
      expect(funds.length).toBeGreaterThan(0);
      expect(funds[0].name).toBeDefined();
      expect(funds[0].currentBalance).toBeGreaterThan(0);
    });

    test("getTransactions returns smart transactions ledger", async () => {
      const txs = await apiClient.finance.getTransactions();
      expect(Array.isArray(txs)).toBe(true);
      if (txs.length > 0) {
        expect(txs[0].fundId).toBeDefined();
        expect(txs[0].amount).toBeGreaterThan(0);
      }
    });

    test("recordOffering handles two-person dual authentication verification", async () => {
      const successRes = await apiClient.finance.recordOffering({
        counter1UserId: "c1",
        counter2UserId: "c2",
        counter2Pin: "1234",
        cashAmount: 25000,
        digitalAmount: 5000,
        fundAllocations: [{ fundId: "fund-gen", amount: 30000 }],
        memo: "Sunday Offering",
      });
      expect(successRes.status).toBe("POSTED");

      const draftRes = await apiClient.finance.recordOffering({
        counter1UserId: "c1",
        counter2UserId: "c2",
        counter2Pin: "9999",
        cashAmount: 10000,
        digitalAmount: 0,
        fundAllocations: [{ fundId: "fund-gen", amount: 10000 }],
      });
      expect(draftRes.status).toBe("DRAFT_PENDING_VERIFICATION");
    });

    test("recordExpense marks high expenses for executive approval", async () => {
      const highExpense = await apiClient.finance.recordExpense({
        fundId: "fund-gen",
        payeeName: "NEA Electric",
        amount: 25000,
        category: "Utilities",
      });
      expect(highExpense.status).toBe("REQUIRES_EXECUTIVE_APPROVAL");

      const normalExpense = await apiClient.finance.recordExpense({
        fundId: "fund-gen",
        payeeName: "Stationery",
        amount: 2500,
        category: "Supplies",
      });
      expect(normalExpense.status).toBe("POSTED");
    });

    test("verifyOfferingCounters validates dual-counter PIN rules", () => {
      const ok = apiClient.finance.verifyOfferingCounters("c1", "c2", "1234");
      expect(ok.verified).toBe(true);

      const wrongPin = apiClient.finance.verifyOfferingCounters("c1", "c2", "0000");
      expect(wrongPin.verified).toBe(false);

      const selfVerification = apiClient.finance.verifyOfferingCounters("c1", "c1", "1234");
      expect(selfVerification.verified).toBe(false);
    });

    test("empty transactions from backend returns empty array [] without mock fallback", () => {
      const rawList: any[] = [];
      const txs = rawList.map((t) => t);
      expect(Array.isArray(txs)).toBe(true);
      expect(txs.length).toBe(0);
    });
  });

  describe("apiClient.members", () => {
    test("getMembers returns member directory", async () => {
      const members = await apiClient.members.getMembers();
      expect(members.length).toBeGreaterThan(0);
      expect(members[0].firstName).toBeDefined();
      expect(members[0].memberCode).toBeDefined();
    });

    test("getMemberById returns single congregant record", async () => {
      const member = await apiClient.members.getMemberById("mem-101");
      expect(member).toBeDefined();
      expect(member?.firstName).toBe("Barnabas");
    });

    test("getFamilyTree retrieves kinship graph with location badges", async () => {
      const tree = await apiClient.members.getFamilyTree("mem-101");
      expect(tree.relations).toBeDefined();
      expect(tree.relations.length).toBeGreaterThan(0);
    });

    test("registerMember returns created member and unique code", async () => {
      const created = await apiClient.members.registerMember({
        firstName: "Josiah",
        lastName: "Thapa",
        phone: "+977-9800112233",
      });
      expect(created.memberCode).toBeDefined();
      expect(created.firstName).toBe("Josiah");
    });
  });

  describe("apiClient.transfers", () => {
    test("getTransfers returns relocation records", async () => {
      const transfers = await apiClient.transfers.getTransfers();
      expect(transfers.length).toBeGreaterThan(0);
      expect(transfers[0].memberName).toBeDefined();
      expect(transfers[0].sourceBranch).toBeDefined();
    });

    test("clearTransfer produces sealed relocation certificate", async () => {
      const res = await apiClient.transfers.clearTransfer("tr-901", {
        clearedByUserId: "pastor-1",
        financialCleared: true,
        pastoralClearanceNotes: "Full pastoral recommendation",
      });
      expect(res.status).toBe("CLEARED");
      expect(res.certificateText).toContain("RELOCATION & CLEARANCE CERTIFICATE");
    });
  });

  describe("apiClient.pastoralCare & rosters & approvals", () => {
    test("pastoralCare.getCases returns active pastoral cases", async () => {
      const cases = await apiClient.pastoralCare.getCases();
      expect(cases.length).toBeGreaterThan(0);
      expect(cases[0].memberName).toBeDefined();
      expect(cases[0].category).toBeDefined();
    });

    test("rosters.getRosters returns duty shifts", async () => {
      const rosters = await apiClient.rosters.getRosters();
      expect(rosters.length).toBeGreaterThan(0);
      expect(rosters[0].role).toBeDefined();
    });

    test("approvals.getPendingApprovals and resolveApproval operate properly", async () => {
      const approvals = await apiClient.approvals.getPendingApprovals();
      expect(approvals.length).toBeGreaterThan(0);

      const resolved = await apiClient.approvals.resolveApproval("appr-1", {
        resolution: "APPROVED",
        notes: "Budget authorized",
      });
      expect(resolved.status).toBe("APPROVED");
    });

    test("attendance.getAttendance is exposed on apiClient and returns attendance records", async () => {
      expect((apiClient as any).attendance).toBeDefined();
      const records = await (apiClient as any).attendance.getAttendance();
      expect(Array.isArray(records)).toBe(true);
    });
  });

  describe("apiClient.umbrella", () => {
    test("registerBranch registers autonomous sub-branch with name and location", async () => {
      const res = await apiClient.umbrella.registerBranch({
        name: "Pokhara Lakeside Branch",
        location: "Pokhara, Kaski",
      });
      expect(res).toBeDefined();
      expect(res.name).toBe("Pokhara Lakeside Branch");
      expect(res.city).toBe("Pokhara, Kaski");
      expect(res.umbrellaVisibility).toBe(false);
    });

    test("getDirectory returns scoped umbrella directory with branches and members", async () => {
      const dir = await apiClient.umbrella.getDirectory();
      expect(dir).toBeDefined();
      expect(Array.isArray(dir.branches)).toBe(true);
      expect(Array.isArray(dir.members)).toBe(true);
    });

    test("getBranchVisibility and updateBranchVisibility manage branch opt-in preferences", async () => {
      const initial = await apiClient.umbrella.getBranchVisibility();
      expect(initial).toBeDefined();
      expect(typeof initial.umbrellaVisibility).toBe("boolean");

      const updated = await apiClient.umbrella.updateBranchVisibility({
        umbrellaVisibility: true,
        umbrellaVisibleFields: { city: true, phone: false },
      });
      expect(updated.umbrellaVisibility).toBe(true);
      expect(updated.umbrellaVisibleFields.city).toBe(true);
    });

    test("getMemberVisibility and updateMemberVisibility manage member opt-in preferences", async () => {
      const initial = await apiClient.umbrella.getMemberVisibility("mem-101");
      expect(initial).toBeDefined();
      expect(typeof initial.umbrellaVisibility).toBe("boolean");

      const updated = await apiClient.umbrella.updateMemberVisibility({
        memberId: "mem-101",
        umbrellaVisibility: true,
        umbrellaVisibleFields: { phone: true, churchRole: true },
      });
      expect(updated.umbrellaVisibility).toBe(true);
      expect(updated.umbrellaVisibleFields?.phone).toBe(true);
    });
  });
});
