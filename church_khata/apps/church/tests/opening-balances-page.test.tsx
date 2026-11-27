import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import {
  OpeningBalancesWizard,
  summarizeOpeningLines,
} from "../app/finance/opening-balances/page";

const LEDGERS = [
  { id: "l-cash", name: "Cash on Hand", code: "1010", balanceType: "DEBIT" as const },
  { id: "l-bank", name: "Church Bank Account", code: "1020", balanceType: "DEBIT" as const },
  { id: "l-fund", name: "Opening Fund Balance", code: "3010", balanceType: "CREDIT" as const },
];

describe("Opening balance setup screen", () => {
  it("explains mid-year adoption and starts with the fiscal year step", () => {
    const html = renderToString(
      <OpeningBalancesWizard initialLedgers={LEDGERS} />,
    );

    expect(html).toContain("Set up opening balances");
    expect(html).toContain("Starting partway through the year?");
    expect(html).toContain("brought-forward values, not offerings or expenses");
    expect(html).toContain("Fiscal year");
    expect(html).toContain("Year starts");
    expect(html).toContain("Year ends");
    expect(html).toContain("Continue to balances");
  });

  it("lists every account with debit/credit and live totals", () => {
    const html = renderToString(
      <OpeningBalancesWizard initialLedgers={LEDGERS} initialStep={2} />,
    );

    expect(html).toContain("Cash on Hand");
    expect(html).toContain("Church Bank Account");
    expect(html).toContain("Opening Fund Balance");
    expect(html).toContain("Debit total:");
    expect(html).toContain("Credit total:");
    expect(html).toContain("Not balanced yet");
  });

  it("warns that opening balances never change receipts or payments", () => {
    const html = renderToString(
      <OpeningBalancesWizard initialLedgers={LEDGERS} initialStep={3} />,
    );

    expect(html).toContain("Review before saving");
    expect(html).toContain(
      "They are not offerings or expenses and will not change this year",
    );
    expect(html).toContain("Confirm &amp; save");
    expect(html).toContain("stored with their fiscal year and posting date");
  });

  it("shows an existing setup instead of asking for it again", () => {
    const html = renderToString(
      <OpeningBalancesWizard
        initialLedgers={LEDGERS}
        initialSetup={{
          configured: true,
          fiscalYearLabel: "2082/83",
          startDate: "2026-07-17",
          endDate: "2027-07-16",
          currency: "NPR",
          status: "POSTED",
          totalDebit: 215000,
          totalCredit: 215000,
          postedAt: "2026-11-27T00:00:00.000Z",
          lines: [],
        }}
      />,
    );

    expect(html).toContain("Opening balances are set for");
    expect(html).toContain("2082/83");
    expect(html).toContain("Existing brought-forward values");
    expect(html).not.toContain("Continue to balances");
  });

  it("requires matching debit and credit totals", () => {
    expect(
      summarizeOpeningLines([
        { amount: 50000, balanceType: "DEBIT" },
        { amount: 10000, balanceType: "CREDIT" },
      ]),
    ).toMatchObject({ debit: 50000, credit: 10000, balanced: false, hasValue: true });

    expect(
      summarizeOpeningLines([
        { amount: 25000, balanceType: "DEBIT" },
        { amount: 25000, balanceType: "CREDIT" },
      ]),
    ).toMatchObject({ debit: 25000, credit: 25000, balanced: true, hasValue: true });

    expect(summarizeOpeningLines([])).toMatchObject({
      debit: 0,
      credit: 0,
      balanced: true,
      hasValue: false,
    });
  });
});
