export class UpdateTenantBranchDto {
  name?: string;
  code?: string;
  city?: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  isMainBranch?: boolean;
  isActive?: boolean;
  parentBranchId?: string | null;
}
