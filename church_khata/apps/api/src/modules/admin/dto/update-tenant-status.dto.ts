export class UpdateTenantStatusDto {
  status!: "ACTIVE" | "SUSPENDED";
  reason?: string;
}
