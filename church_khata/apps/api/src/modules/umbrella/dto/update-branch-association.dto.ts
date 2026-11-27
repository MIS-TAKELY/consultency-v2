export class UpdateBranchAssociationDto {
  branchId?: string;
  organizationId?: string;
  parentOrganizationId!: string | null;
}
