export class CreateTenantUserDto {
  name!: string;
  email!: string;
  role?: "PASTOR" | "TREASURER" | "BRANCH_HEAD" | "CHURCH_HEAD" | "MEMBER" | string;
  branchId?: string;
  pin?: string;
}
