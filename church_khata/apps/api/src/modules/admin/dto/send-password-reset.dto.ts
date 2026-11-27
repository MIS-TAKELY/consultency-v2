export class SendPasswordResetDto {
  userId?: string;
  email?: string;
  mode?: "reset_link" | "temp_password";
  redirectTo?: string;
}
