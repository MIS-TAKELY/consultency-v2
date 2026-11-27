export class UpdateBranchVisibilityDto {
  branchId?: string;
  umbrellaVisibility?: boolean;
  umbrellaVisibleFields?: Record<string, boolean>;
}
