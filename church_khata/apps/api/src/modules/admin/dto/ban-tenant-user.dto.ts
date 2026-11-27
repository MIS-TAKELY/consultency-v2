export class BanTenantUserDto {
  banned!: boolean;
  reason?: string;
  expiresAt?: string | null;
}
