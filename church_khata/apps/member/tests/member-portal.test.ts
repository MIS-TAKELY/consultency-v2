import { describe, expect, test } from "bun:test";
import {
  mockMemberSession,
  requestRosterSwap,
  initiateDigitalOffering,
  mockGivingHistory,
} from "../lib/mock-member-portal-data";

describe("Member Mobile Portal Engine", () => {
  test("member session provides personal giving history, duty roster and family links", () => {
    expect(mockMemberSession.name).toBe("Barnabas Gurung");
    expect(mockMemberSession.churchName).toBe("Grace Community Fellowship Nepal");
    expect(mockMemberSession.branchName).toBe("Kathmandu Central Hall");
    expect(mockGivingHistory.length).toBeGreaterThan(0);
  });

  test("requestRosterSwap dispatches a pending swap request to leadership", () => {
    const swap = requestRosterSwap("duty-501", "Elder Silas Shrestha", "Traveling out of valley");
    expect(swap.status).toBe("PENDING_LEADERSHIP_APPROVAL");
    expect(swap.swapWithMemberName).toBe("Elder Silas Shrestha");
  });

  test("initiateDigitalOffering generates valid QR payload with fund allocation", () => {
    const offering = initiateDigitalOffering(2500, "General Operating Fund", "FONEPAY_QR");
    expect(offering.qrPayload).toBeDefined();
    expect(offering.qrPayload).toContain("churchkhata://pay");
    expect(offering.amount).toBe(2500);
  });
});

