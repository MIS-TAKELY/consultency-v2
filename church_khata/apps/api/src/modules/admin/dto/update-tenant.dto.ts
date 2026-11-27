export class UpdateTenantDto {
  name?: string;
  slug?: string;
  denomination?: string | null;
  customDomain?: string | null;
  contactEmail?: string;
  contactPhone?: string;
  city?: string;
  country?: string;
  notes?: string;
  isNetworkHead?: boolean;
  parentOrganizationId?: string | null;
  trialEndsAt?: string | null;
  subscriptionEndsAt?: string | null;
  memberLimitOverride?: number | null;
  branchLimitOverride?: number | null;
}
