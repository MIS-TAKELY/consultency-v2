export class CreateTenantBranchDto {
  name!: string;
  code?: string;
  city?: string;
  address?: string;
  phone?: string;
  email?: string;
  /** Optional branch-pastor login: when present a BRANCH_HEAD account is created and emailed. */
  pastorName?: string;
  pastorEmail?: string;
  isMainBranch?: boolean;
  parentBranchId?: string | null;
}
