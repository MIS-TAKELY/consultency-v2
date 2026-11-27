export interface ChurchFund {
  id: string;
  name: string;
  code: string;
  type: "UNRESTRICTED" | "RESTRICTED";
  currentBalance: number;
  budgetAmount: number;
  color: string;
}

export interface SmartTransaction {
  id: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  fundId: string;
  fundName: string;
  category: string;
  amount: number;
  dateAd: string;
  dateBs: string;
  fiscalYearBs: string;
  monthBs: number;
  recordedBy: string;
  verifiedBy: string | null;
  status: "DRAFT_PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
  voucherReceiptUrl?: string;
  notes?: string;
  contributorName?: string;
}

export const mockFunds: ChurchFund[] = [
  {
    id: "fund-gen",
    name: "General Operating Fund",
    code: "GEN-01",
    type: "UNRESTRICTED",
    currentBalance: 345000,
    budgetAmount: 400000,
    color: "#2563EB",
  },
  {
    id: "fund-bld",
    name: "Building Project Fund",
    code: "BLD-02",
    type: "RESTRICTED",
    currentBalance: 1250000,
    budgetAmount: 1500000,
    color: "#059669",
  },
  {
    id: "fund-mis",
    name: "Missions & Outreach",
    code: "MIS-03",
    type: "RESTRICTED",
    currentBalance: 185000,
    budgetAmount: 200000,
    color: "#7C3AED",
  },
  {
    id: "fund-yth",
    name: "Youth Fellowship Fund",
    code: "YTH-04",
    type: "RESTRICTED",
    currentBalance: 62000,
    budgetAmount: 80000,
    color: "#D97706",
  },
  {
    id: "fund-wlf",
    name: "Benevolence / Welfare Fund",
    code: "WLF-05",
    type: "RESTRICTED",
    currentBalance: 95000,
    budgetAmount: 100000,
    color: "#DC2626",
  },
];

export const mockTransactions: SmartTransaction[] = [
  {
    id: "tx-200",
    type: "INCOME",
    fundId: "fund-gen",
    fundName: "General Operating Fund",
    category: "Prior FY Annual Thanksgiving Offering",
    amount: 35000,
    dateAd: "2026-04-10",
    dateBs: "2082-12-28",
    fiscalYearBs: "2082/83",
    monthBs: 12,
    recordedBy: "Deacon Mark Gurung",
    verifiedBy: "Elder Silas Shrestha",
    status: "VERIFIED",
    notes: "Prior year closing thanksgiving collection",
  },
  {
    id: "tx-201",
    type: "INCOME",
    fundId: "fund-gen",
    fundName: "General Operating Fund",
    category: "Sunday Service Offering",
    amount: 48500,
    dateAd: "2026-11-15",
    dateBs: "2083-07-30",
    fiscalYearBs: "2083/84",
    monthBs: 7,
    recordedBy: "Deacon Mark Gurung",
    verifiedBy: "Elder Silas Shrestha",
    status: "VERIFIED",
    voucherReceiptUrl: "/vouchers/offering-nov15.jpg",
    notes: "Regular Sunday collection (Cash NPR 35k + QR NPR 13.5k)",
  },
  {
    id: "tx-202",
    type: "INCOME",
    fundId: "fund-bld",
    fundName: "Building Project Fund",
    category: "Dedicated Tithes & Building Pledge",
    amount: 150000,
    dateAd: "2026-11-16",
    dateBs: "2083-08-01",
    fiscalYearBs: "2083/84",
    monthBs: 8,
    recordedBy: "Treasurer Sunita Rai",
    verifiedBy: "Pastor Samuel Thapa",
    status: "VERIFIED",
    contributorName: "Brother Daniel Tamang",
    notes: "Pledge installment #4",
  },
  {
    id: "tx-203",
    type: "EXPENSE",
    fundId: "fund-gen",
    fundName: "General Operating Fund",
    category: "Church Hall Electricity & Utilities",
    amount: 12400,
    dateAd: "2026-11-17",
    dateBs: "2083-08-02",
    fiscalYearBs: "2083/84",
    monthBs: 8,
    recordedBy: "Treasurer Sunita Rai",
    verifiedBy: "Pastor Samuel Thapa",
    status: "VERIFIED",
    voucherReceiptUrl: "/vouchers/nea-bill-nov.jpg",
    notes: "NEA electricity bill receipt attached",
  },
  {
    id: "tx-204",
    type: "EXPENSE",
    fundId: "fund-wlf",
    fundName: "Benevolence / Welfare Fund",
    category: "Medical Assistance for Needy Family",
    amount: 15000,
    dateAd: "2026-11-18",
    dateBs: "2083-08-03",
    fiscalYearBs: "2083/84",
    monthBs: 8,
    recordedBy: "Treasurer Sunita Rai",
    verifiedBy: "Pastor Samuel Thapa",
    status: "VERIFIED",
    voucherReceiptUrl: "/vouchers/hospital-receipt.jpg",
    notes: "Approved by Deacon Board for Sister Maya",
  },
  {
    id: "tx-205",
    type: "INCOME",
    fundId: "fund-mis",
    fundName: "Missions & Outreach",
    category: "Rural Outreach Offering",
    amount: 22000,
    dateAd: "2026-11-19",
    dateBs: "2083-08-04",
    fiscalYearBs: "2083/84",
    monthBs: 8,
    recordedBy: "Deacon Mark Gurung",
    verifiedBy: null,
    status: "DRAFT_PENDING_VERIFICATION",
    notes: "Awaiting second counter PIN confirmation",
  },
];

export function verifyOfferingCounters(
  counter1Id: string,
  counter2Id: string,
  counter2Pin: string
): { verified: boolean; status: "VERIFIED" | "REJECTED"; message: string } {
  if (counter1Id === counter2Id) {
    return {
      verified: false,
      status: "REJECTED",
      message: "Security violation: Counting requires a different verifier. Counter 1 cannot verify themselves.",
    };
  }

  // Pre-configured mock PIN for Counter 2 is "1234"
  if (counter2Pin === "1234") {
    return {
      verified: true,
      status: "VERIFIED",
      message: "Two-person verification successful. Offering posted to General Ledger.",
    };
  }

  return {
    verified: false,
    status: "REJECTED",
    message: "Invalid 4-digit verification PIN for Counter 2.",
  };
}

export function parseNepaliFiscalYear(dateBs: string): string {
  const parts = dateBs.split("-");
  if (parts.length < 2) return "2083/84";
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  if (month >= 4) {
    const nextYear = (year + 1).toString().slice(-2);
    return `${year}/${nextYear}`;
  } else {
    const prevYear = year - 1;
    const thisYear = year.toString().slice(-2);
    return `${prevYear}/${thisYear}`;
  }
}

export function calculateFundBalances(
  funds: ChurchFund[],
  transactions: SmartTransaction[],
  fiscalYear?: string
): Array<ChurchFund & { netIncome: number; netExpense: number }> {
  return funds.map((f) => {
    const fundTxs = transactions.filter(
      (t) => t.fundId === f.id && t.status === "VERIFIED" && (!fiscalYear || t.fiscalYearBs === fiscalYear)
    );
    const netIncome = fundTxs
      .filter((t) => t.type === "INCOME")
      .reduce((sum, t) => sum + t.amount, 0);
    const netExpense = fundTxs
      .filter((t) => t.type === "EXPENSE")
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      ...f,
      netIncome,
      netExpense,
      currentBalance: f.currentBalance + netIncome - netExpense,
    };
  });
}

