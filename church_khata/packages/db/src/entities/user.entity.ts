export type UserRole = "SUPER_ADMIN" | "CHURCH_HEAD" | "BRANCH_HEAD" | "TREASURER" | "VOLUNTEER" | "MEMBER";

export class UserEntity {
  id: string = "";
  tenantId: string | null = null;
  phone: string = "";
  email: string | null = null;
  fullName: string = "";
  role: UserRole = "MEMBER";
  isActive: boolean = true;
  fourDigitPinHash: string | null = null;
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

