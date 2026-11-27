export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";

export class AccountEntity {
  id: string = "";
  tenantId: string = "";
  accountNumber: string = "";
  name: string = "";
  type: AccountType = "ASSET";
  parentAccountId: string | null = null;
  isActive: boolean = true;
}

