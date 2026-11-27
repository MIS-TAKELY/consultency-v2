import { describe, expect, test } from "bun:test";
import {
  mockFunds,
  mockTransactions,
  verifyOfferingCounters,
  calculateFundBalances,
} from "../lib/mock-finance-data";

describe("Smart Khata Finance Engine", () => {
  test("mock funds include unrestricted General and restricted Building & Missions", () => {
    const fundNames = mockFunds.map(f => f.name);
    expect(fundNames).toContain("General Operating Fund");
    expect(fundNames).toContain("Building Project Fund");
    expect(fundNames).toContain("Missions & Outreach");
  });

  test("two-person verification succeeds when Counter 2 enters correct PIN", () => {
    const result = verifyOfferingCounters("user-counter1", "user-counter2", "1234");
    expect(result.verified).toBe(true);
    expect(result.status).toBe("VERIFIED");
  });

  test("two-person verification fails when Counter 2 enters wrong PIN", () => {
    const result = verifyOfferingCounters("user-counter1", "user-counter2", "9999");
    expect(result.verified).toBe(false);
    expect(result.status).toBe("REJECTED");
  });

  test("two-person verification rejects self-verification (Counter 1 == Counter 2)", () => {
    const result = verifyOfferingCounters("user-counter1", "user-counter1", "1234");
    expect(result.verified).toBe(false);
    expect(result.message).toContain("different verifier");
  });

  test("calculateFundBalances correctly tallies income and expense per fund", () => {
    const balances = calculateFundBalances(mockFunds, mockTransactions);
    expect(balances.length).toBe(mockFunds.length);
    const general = balances.find(b => b.name === "General Operating Fund");
    expect(general).toBeDefined();
    expect(general!.currentBalance).toBeGreaterThan(0);
  });

  test("calculateFundBalances filters transactions by Nepali fiscal year", () => {
    const fy8384 = calculateFundBalances(mockFunds, mockTransactions, "2083/84");
    const fy8283 = calculateFundBalances(mockFunds, mockTransactions, "2082/83");

    expect(fy8384).toBeDefined();
    expect(fy8283).toBeDefined();
    const gen8384 = fy8384.find(f => f.code === "GEN-01");
    const gen8283 = fy8283.find(f => f.code === "GEN-01");
    expect(gen8384?.netIncome).not.toBe(gen8283?.netIncome);
  });
});

