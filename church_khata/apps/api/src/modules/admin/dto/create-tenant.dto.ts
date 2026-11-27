export class CreateTenantDto {
  name!: string;
  slug?: string;
  denomination?: string;
  subscriptionPlan?: "STARTER" | "GROWTH" | "ENTERPRISE" | string;
  contactEmail?: string;
  contactPhone?: string;
}
