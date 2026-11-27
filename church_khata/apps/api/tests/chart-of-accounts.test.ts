import { describe, expect, test } from "bun:test";
import {
  ACCOUNT_CLASS_ORDER,
  DEFAULT_CHART_ACCOUNTS,
  normalBalanceFor,
} from "@church-khata/db";
import { ChartOfAccountsService } from "../src/modules/finance/services/chart-of-accounts.service";

const ORG = "org-chart-test";

function serviceWithIncomeLedger() {
  const service = new ChartOfAccountsService();
  service.seed(ORG, [
    {
      id: "ledger-gen",
      name: "General Tithes & Offerings",
      code: "LED-GEN-INC",
      accountClass: "INCOME",
      balanceType: "CREDIT",
      isActive: true,
      description: null,
      groupName: "Direct Church Income",
      fundId: null,
    },
  ]);
  return service;
}

describe("Chart of accounts", () => {
  test("derives the normal balance and group from the account class", async () => {
    const service = serviceWithIncomeLedger();

    const cash = await service.create(ORG, {
      name: "Petty Cash",
      accountClass: "ASSET",
    });
    expect(cash.balanceType).toBe("DEBIT");
    expect(cash.code).toBe("AST-001");
    expect(cash.groupName).toBe("Assets");

    const loan = await service.create(ORG, {
      name: "Bank Loan",
      accountClass: "LIABILITY",
      code: "lia-loan",
    });
    expect(loan.code).toBe("LIA-LOAN");
    expect(loan.balanceType).toBe("CREDIT");
    expect(loan.groupName).toBe("Liabilities");
  });

  test("rejects duplicate codes and unknown classes", async () => {
    const service = serviceWithIncomeLedger();
    await service.create(ORG, { name: "Cash in Hand", accountClass: "ASSET" });

    await expect(
      service.create(ORG, {
        name: "Another cash",
        accountClass: "ASSET",
        code: "AST-001",
      }),
    ).rejects.toThrow('An account with code "AST-001" already exists.');

    await expect(
      service.create(ORG, { name: "Weird account", accountClass: "CAPITAL" }),
    ).rejects.toThrow("Account class must be one of");
  });

  test("deactivates an account without deleting it", async () => {
    const service = serviceWithIncomeLedger();
    const expense = await service.create(ORG, {
      name: "Loan Interest",
      accountClass: "EXPENSE",
    });

    const updated = await service.update(ORG, expense.id, { isActive: false });
    expect(updated.isActive).toBe(false);
    expect(updated.id).toBe(expense.id);

    const listed = await service.list(ORG);
    const found = listed.find((account) => account.id === expense.id);
    expect(found?.isActive).toBe(false);
    expect(listed.length).toBe(2);
  });

  test("scopes accounts to their own church", async () => {
    const service = serviceWithIncomeLedger();
    const other = await service.create("org-other", {
      name: "Other Church Cash",
      accountClass: "ASSET",
    });
    expect(other.code).toBe("AST-001");

    const mine = await service.list(ORG);
    expect(mine.some((account) => account.id === other.id)).toBe(false);
  });

  test("template covers all five classes with unique codes and correct sides", () => {
    const codes = DEFAULT_CHART_ACCOUNTS.map((account) => account.code);
    expect(new Set(codes).size).toBe(codes.length);

    for (const accountClass of ACCOUNT_CLASS_ORDER) {
      expect(
        DEFAULT_CHART_ACCOUNTS.some((account) => account.accountClass === accountClass),
      ).toBe(true);
    }

    for (const account of DEFAULT_CHART_ACCOUNTS) {
      expect(account.balanceType).toBe(normalBalanceFor(account.accountClass));
    }

    const incomeCodes = DEFAULT_CHART_ACCOUNTS.filter(
      (account) => account.accountClass === "INCOME",
    ).map((account) => account.code);
    expect(incomeCodes).toContain("LED-GEN-INC");
    expect(incomeCodes).toContain("LED-BLD-INC");
    expect(incomeCodes).toContain("LED-MIS-INC");
  });
});
