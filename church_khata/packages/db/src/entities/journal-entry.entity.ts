export class JournalEntryLine {
  id: string = "";
  journalEntryId: string = "";
  accountId: string = "";
  fundId: string = "";
  debit: number = 0;
  credit: number = 0;
  description: string | null = null;
}

export class JournalEntryEntity {
  id: string = "";
  tenantId: string = "";
  branchId: string = "";
  entryNumber: string = "";
  date: Date = new Date();
  dateBs: string = ""; // e.g. "2083-08-05"
  monthBs: number = 8;
  fiscalYearBs: string = "2083/84";
  memo: string = "";
  referenceVoucherUrl: string | null = null;
  isVerified: boolean = false;
  verifiedByUserId: string | null = null;
  verifiedAt: Date | null = null;
  lines: JournalEntryLine[] = [];
  createdAt: Date = new Date();
}

