import { describe, expect, test, beforeAll } from "bun:test";
import { MemberPortalService } from "../src/modules/member-portal/services/member-portal.service";
import { MemberPortalController } from "../src/modules/member-portal/controllers/member-portal.controller";
import { MemberRepository } from "../src/modules/members/repositories/member.repository";
import { DutyRosterRepository } from "../src/modules/rosters/repositories/duty-roster.repository";

describe("Backend Member Portal Service & Controller", () => {
  let service: MemberPortalService;
  let controller: MemberPortalController;
  let memberRepo: MemberRepository;
  let rosterRepo: DutyRosterRepository;

  beforeAll(() => {
    memberRepo = new MemberRepository();
    rosterRepo = new DutyRosterRepository();
    service = new MemberPortalService(memberRepo, rosterRepo);
    controller = new MemberPortalController(service);
  });

  describe("getMe", () => {
    test("returns current member profile with attendance streak and assigned branch", async () => {
      const profile = await service.getMe("mem-101");
      expect(profile).toBeDefined();
      expect(profile.memberCode).toContain("MEM-");
      expect(profile.fullName).toBeDefined();
      expect(profile.branchName).toBeDefined();
      expect(profile.consecutiveSundaysAttended).toBeGreaterThanOrEqual(1);
    });

    test("controller delegates getMe to service", async () => {
      const res = await controller.getMe("mem-101");
      expect(res.memberCode).toContain("MEM-");
    });
  });

  describe("getGivingSummary", () => {
    test("aggregates giving records and calculates YTD total", async () => {
      const summary = await service.getGivingSummary("mem-101");
      expect(summary.ytdGiving).toBeGreaterThan(0);
      expect(summary.receipts.length).toBeGreaterThan(0);
      expect(summary.receipts[0].fundName).toBeDefined();
      expect(summary.receipts[0].amount).toBeGreaterThan(0);
    });
  });

  describe("generateDigitalOfferingQr", () => {
    test("generates valid QR payload with target fund and gateway method", () => {
      const qr = service.generateDigitalOfferingQr({
        amount: 2500,
        fundName: "Building Project Fund",
        method: "FONEPAY_QR",
      });
      expect(qr.qrPayload).toContain("churchkhata://pay");
      expect(qr.reference).toContain("CK-OFFER-");
      expect(qr.amount).toBe(2500);
      expect(qr.expirySeconds).toBe(300);
    });

    test("rejects non-positive offering amount", () => {
      expect(() => {
        service.generateDigitalOfferingQr({
          amount: 0,
          fundName: "General Fund",
          method: "ESEWA",
        });
      }).toThrow();
    });
  });

  describe("getDuties & requestDutySwap", () => {
    test("retrieves upcoming ministry assignments", async () => {
      const duties = await service.getMyDuties("mem-101");
      expect(Array.isArray(duties)).toBe(true);
    });

    test("submits peer duty swap request", async () => {
      const res = await service.requestDutySwap(
        "duty-501",
        "Elder Silas Shrestha",
        "Family commitment"
      );
      expect(res.status).toBe("PENDING_LEADERSHIP_APPROVAL");
      expect(res.swapWithMemberName).toBe("Elder Silas Shrestha");
    });
  });

  describe("getFamily", () => {
    test("returns household members and flags relocated relatives with branch pin", async () => {
      const family = await service.getFamily("mem-101");
      expect(family.householdName).toBeDefined();
      expect(family.members.length).toBeGreaterThan(0);

      const relocated = family.members.find((m: any) => m.isRelocated);
      if (relocated) {
        expect(relocated.relocatedBranchName).toBeDefined();
      }
    });

    test("controller exposes getFamily endpoint", async () => {
      const res = await controller.getFamily("mem-101");
      expect(res.members).toBeDefined();
    });
  });

  describe("updateProfile", () => {
    test("updates member phone and consent settings", async () => {
      const updated = await service.updateProfile("mem-101", {
        phone: "+977-9800000000",
        dataSharingConsent: true,
      });
      expect(updated.phone).toBe("+977-9800000000");
      expect(updated.dataSharingConsent).toBe(true);
    });

    test("controller exposes updateProfile patch", async () => {
      const res = await controller.updateProfile({
        memberId: "mem-101",
        phone: "+977-9811111111",
      });
      expect(res.phone).toBe("+977-9811111111");
    });
  });
});
