import { describe, expect, test } from "bun:test";
import { BadRequestException } from "@nestjs/common";
import {
  SetupOpeningBalancesService,
  LedgerRef,
} from "../src/modules/finance/services/setup-opening-balances.service";
import { FinanceController } from "../src/modules/finance/controllers/finance.controller";

const ORG = "11111111-1111-4111-8111-111111111111";

const LEDGERS: LedgerRef[] = [
  { id: "l-cash", name: "Cash on Hand", code: "1010", balanceType: "DEBIT" },
  { id: "l-bank", name: "Church Bank Account", code: "1020", balanceType: "DEBIT" },
  { id: "l-chairs", name: "Furniture & Equipment", code: "1510", balanceType: "DEBIT" },
  { id: "l-fund", name: "Opening Fund Balance", code: "3010", balanceType: "CREDIT" },
];

const BASE = {
  organizationId: ORG,
  fiscalYearLabel: "2082/83",
  startDate: "2026-07-17",
  endDate: "2027-07-16",
  currency: "NPR",
};

function setupService() {
  const service = new SetupOpeningBalancesService();
  service.seedLedgers(ORG, LEDGERS);
  return service;
}

function openingBalances(service: SetupOpeningBalancesService) {
  return new FinanceController(
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    undefined,
    undefined,
    service,
  );
}

describe("guided opening balances for mid-year adoption", () => {
  test("records brought-forward values separate from current activity", async () => {
    const service = setupService();
    const view = await service.execute({
      ...BASE,
      lines: [
        { ledgerId: "l-cash", amount: 25000 },
        { ledgerId: "l-bank", amount: 150000 },
        { ledgerId: "l-chairs", amount: 40000 },
        { ledgerId: "l-fund", amount: 215000 },
      ],
    });

    expect(view.configured).toBe(true);
    expect(view.fiscalYearLabel).toBe("2082/83");
    expect(view.startDate).toBe("2026-07-17");
    expect(view.currency).toBe("NPR");
    expect(view.status).toBe("POSTED");
    expect(view.totalDebit).toBe(215000);
    expect(view.totalCredit).toBe(215000);
    expect(view.lines).toHaveLength(4);
    expect(view.lines[0]).toEqual({
      ledgerId: "l-cash",
      ledgerCode: "1010",
      ledgerName: "Cash on Hand",
      amount: 25000,
      balanceType: "DEBIT",
      note: null,
    });
  });

  test("reports whether a fiscal year is already configured", async () => {
    const service = setupService();
    expect(await service.get(ORG)).toMatchObject({ configured: false });

    await service.execute({
      ...BASE,
      lines: [
        { ledgerId: "l-cash", amount: 5000 },
        { ledgerId: "l-fund", amount: 5000 },
      ],
    });

    const status = await service.get(ORG);
    expect(status.configured).toBe(true);
    expect(status.fiscalYearLabel).toBe("2082/83");
    expect(status.totalDebit).toBe(5000);
  });

  test("refuses to overwrite an existing fiscal year", async () => {
    const service = setupService();
    const payload = {
      ...BASE,
      lines: [
        { ledgerId: "l-cash", amount: 5000 },
        { ledgerId: "l-fund", amount: 5000 },
      ],
    };
    await service.execute(payload);

    await expect(service.execute(payload)).rejects.toThrow(BadRequestException);
    await expect(service.execute(payload)).rejects.toThrow(
      "already set",
    );
  });

  test("rejects unbalanced opening balances before saving anything", async () => {
    const service = setupService();

    await expect(
      service.execute({
        ...BASE,
        lines: [
          { ledgerId: "l-cash", amount: 50000 },
          { ledgerId: "l-fund", amount: 10000 },
        ],
      }),
    ).rejects.toThrow(/Debit and credit totals must match/);

    expect(await service.get(ORG)).toMatchObject({ configured: false });
  });

  test("rejects impossible fiscal years and bad rows", async () => {
    const service = setupService();
    const balanced = [
      { ledgerId: "l-cash", amount: 1000 },
      { ledgerId: "l-fund", amount: 1000 },
    ];

    await expect(
      service.execute({ ...BASE, endDate: "2026-07-16", lines: balanced }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.execute({ ...BASE, startDate: "17/07/2026", lines: balanced }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.execute({ ...BASE, fiscalYearLabel: "FY 82", lines: balanced }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.execute({ ...BASE, currency: "RUPEE", lines: balanced }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.execute({ ...BASE, lines: [] }),
    ).rejects.toThrow(BadRequestException);
  });

  test("rejects duplicate accounts, unknown accounts and negative amounts", async () => {
    const service = setupService();

    await expect(
      service.execute({
        ...BASE,
        lines: [
          { ledgerId: "l-cash", amount: 1000 },
          { ledgerId: "l-cash", amount: 1000 },
        ],
      }),
    ).rejects.toThrow(/already used/);

    await expect(
      service.execute({
        ...BASE,
        lines: [
          { ledgerId: "l-unknown", amount: 1000 },
          { ledgerId: "l-fund", amount: 1000 },
        ],
      }),
    ).rejects.toThrow(/does not belong to this church/);

    await expect(
      service.execute({
        ...BASE,
        lines: [
          { ledgerId: "l-cash", amount: -100 },
          { ledgerId: "l-fund", amount: 100 },
        ],
      }),
    ).rejects.toThrow(/must be zero or a positive number/);

    await expect(
      service.execute({
        ...BASE,
        lines: [
          { ledgerId: "l-cash", amount: 0 },
          { ledgerId: "l-fund", amount: 0 },
        ],
      }),
    ).rejects.toThrow(/greater than zero/);
  });

  test("requires a chart of accounts before adoption", async () => {
    const service = new SetupOpeningBalancesService();
    await expect(
      service.execute({
        ...BASE,
        lines: [
          { ledgerId: "l-cash", amount: 1000 },
          { ledgerId: "l-fund", amount: 1000 },
        ],
      }),
    ).rejects.toThrow(/chart of accounts/i);
  });

  test("exposes ledger list and setup through the finance controller", async () => {
    const service = setupService();
    const ctrl = openingBalances(service);

    const ledgers = await ctrl.getLedgers(ORG, { tenantId: ORG, headers: {} });
    expect(ledgers.map((ledger) => ledger.code)).toEqual([
      "1010",
      "1020",
      "1510",
      "3010",
    ]);

    const created = await ctrl.setupOpeningBalances(
      {
        fiscalYearLabel: "2082/83",
        startDate: "2026-07-17",
        endDate: "2027-07-16",
        lines: [
          { ledgerId: "l-cash", amount: 7500 },
          { ledgerId: "l-fund", amount: 7500 },
        ],
      },
      ORG,
      undefined,
      { tenantId: ORG, headers: {} },
    );
    expect(created.configured).toBe(true);
    expect(created.totalDebit).toBe(7500);

    const status = await ctrl.getOpeningBalancesStatus(ORG, "2082/83", {
      tenantId: ORG,
      headers: {},
    });
    expect(status.configured).toBe(true);
  });
});
