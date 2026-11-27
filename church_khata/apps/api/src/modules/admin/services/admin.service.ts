import {
  Injectable,
  Logger,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { hashPassword } from "better-auth/crypto";
import crypto from "crypto";
import { AdminRepository } from "../repositories/admin.repository";
import {
  BanTenantUserDto,
  CreateTenantBranchDto,
  CreateTenantDto,
  CreateTenantUserDto,
  SendPasswordResetDto,
  UpdateSettingsDto,
  UpdateTenantBranchDto,
  UpdateTenantDto,
} from "../dto";
import {
  MailService,
  buildPasswordResetUrl,
  validateRedirectTo,
} from "./mail.service";

const VALID_PLANS = ["STARTER", "GROWTH", "ENTERPRISE"] as const;
const VALID_STATUSES = ["ACTIVE", "SUSPENDED"] as const;
const VALID_STAFF_ROLES = [
  "PASTOR",
  "TREASURER",
  "BRANCH_HEAD",
  "CHURCH_HEAD",
  "MEMBER",
] as const;

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly repository: AdminRepository,
    private readonly mailService: MailService,
  ) {}

  async getTenants() {
    return this.repository.findAllTenants();
  }

  async createTenant(input: CreateTenantDto) {
    this.assertPlainObject(input, "Organization payload");
    if (input.name !== undefined && typeof input.name !== "string") {
      throw new BadRequestException("Organization name must be a string.");
    }
    const trimmedName =
      typeof input.name === "string" ? input.name.trim() : "";
    if (!trimmedName) {
      throw new BadRequestException("Organization name is required.");
    }

    this.assertOptionalString(input.slug, "slug");
    this.assertOptionalString(input.denomination, "denomination");
    this.assertOptionalString(input.subscriptionPlan, "subscriptionPlan");
    this.assertOptionalString(input.contactEmail, "Contact email");
    this.assertOptionalString(input.contactPhone, "contactPhone");

    const slug = (input.slug || trimmedName)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    if (!slug) {
      throw new BadRequestException("A valid organization slug is required.");
    }

    if (input.contactEmail !== undefined) {
      this.assertValidEmail(input.contactEmail, "Contact email");
    }

    if (
      input.subscriptionPlan !== undefined &&
      !VALID_PLANS.includes(input.subscriptionPlan.toUpperCase() as any)
    ) {
      throw new BadRequestException(
        "Subscription plan must be 'STARTER', 'GROWTH', or 'ENTERPRISE'.",
      );
    }

    const userEmail = (input.contactEmail || `pastor@${slug}.org.np`)
      .toLowerCase()
      .trim();

    const plainPassword = this.generateTemporaryPassword();
    const pin = this.generatePin();

    const hashedPassword = await hashPassword(plainPassword);
    const hashedPin = await hashPassword(pin);

    const createdTenant = await this.repository.createTenant({
      ...input,
      name: trimmedName,
      slug,
      subscriptionPlan: input.subscriptionPlan?.toUpperCase() || "STARTER",
      userEmail,
      hashedPassword,
      pin,
      hashedPin,
    });

    const emailRecipient = input.contactEmail?.trim() || userEmail;
    const emailResult = await this.mailService.sendTenantCredentials({
      to: emailRecipient,
      tenantName: trimmedName,
      slug,
      userId: userEmail,
      password: plainPassword,
      pin,
    });

    this.repository.addAuditLog?.({
      actorName: "Super Admin",
      actorRole: "SUPER_ADMIN",
      tenantId: createdTenant.id,
      tenantName: createdTenant.name || trimmedName,
      action: "TENANT_ONBOARDED_AND_CREDENTIALS_DISPATCHED",
      details: {
        slug,
        userEmail,
        recipientEmail: emailRecipient,
        emailSent: emailResult.success,
        ...(emailResult.messageId ? { messageId: emailResult.messageId } : {}),
        ...(emailResult.error ? { error: emailResult.error } : {}),
      },
      status: emailResult.success ? "SUCCESS" : "WARNING",
    });

    this.logger.log(
      `Tenant "${trimmedName}" (${slug}) created. Credentials dispatched to ${emailRecipient}: ${
        emailResult.success ? "SUCCESS" : "FAILED (" + emailResult.error + ")"
      }`,
    );

    return {
      ...createdTenant,
      emailSent: emailResult.success,
      emailRecipient,
      messageId: emailResult.messageId,
      ...(emailResult.error ? { error: emailResult.error } : {}),
    };
  }

  private generateTemporaryPassword(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    let randomSuffix = "";
    for (let i = 0; i < 8; i++) {
      randomSuffix += chars.charAt(crypto.randomInt(0, chars.length));
    }
    return `CK@${randomSuffix}!`;
  }

  private generatePin(): string {
    return String(crypto.randomInt(1000, 10000));
  }

  private assertPlainObject(value: unknown, label = "Request payload"): void {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new BadRequestException(`${label} must be a JSON object.`);
    }
  }

  private assertOptionalString(
    value: unknown,
    fieldName: string,
    options?: { allowNull?: boolean },
  ) {
    if (value === undefined) return;
    if (value === null) {
      if (options?.allowNull) return;
      throw new BadRequestException(`${fieldName} must be a string.`);
    }
    if (typeof value !== "string") {
      throw new BadRequestException(`${fieldName} must be a string.`);
    }
  }

  private assertValidEmail(email: string, label = "Contact email") {
    if (typeof email !== "string") {
      throw new BadRequestException(`${label} must be a string.`);
    }
    const normalized = email.trim();
    if (normalized && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      throw new BadRequestException(`${label} must be a valid email address.`);
    }
  }

  private assertValidIsoDate(value: string, fieldName: string) {
    if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
      throw new BadRequestException(`${fieldName} must be a valid ISO date.`);
    }
  }

  private assertNonNegativeInt(value: unknown, fieldName: string) {
    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 0
    ) {
      throw new BadRequestException(
        `${fieldName} must be a non-negative integer.`,
      );
    }
  }

  private assertSafeRedirectTo(
    redirectTo: string,
    tenant?: { slug?: string | null; customDomain?: string | null },
    checkOrigin = false,
  ) {
    if (typeof redirectTo !== "string") {
      throw new BadRequestException("redirectTo must be a string.");
    }
    const result = validateRedirectTo(redirectTo, {
      slug: tenant?.slug,
      customDomain: tenant?.customDomain,
      checkOrigin,
    });
    if (!result.valid) {
      throw new BadRequestException(result.reason);
    }
  }

  async getTenantDetail(id: string) {
    return this.repository.getTenantDetail(id);
  }

  async updateTenant(id: string, input: UpdateTenantDto) {
    this.assertPlainObject(input, "Update payload");

    this.assertOptionalString(input.name, "Church name");
    this.assertOptionalString(input.slug, "slug");
    this.assertOptionalString(input.denomination, "denomination", {
      allowNull: true,
    });
    this.assertOptionalString(input.customDomain, "customDomain", {
      allowNull: true,
    });
    this.assertOptionalString(input.contactEmail, "Contact email");
    this.assertOptionalString(input.contactPhone, "contactPhone");
    this.assertOptionalString(input.city, "city");
    this.assertOptionalString(input.country, "country");
    this.assertOptionalString(input.notes, "notes");
    this.assertOptionalString(
      input.parentOrganizationId,
      "parentOrganizationId",
      { allowNull: true },
    );
    this.assertOptionalString(input.trialEndsAt, "trialEndsAt", {
      allowNull: true,
    });
    this.assertOptionalString(input.subscriptionEndsAt, "subscriptionEndsAt", {
      allowNull: true,
    });

    if (
      input.isNetworkHead !== undefined &&
      typeof input.isNetworkHead !== "boolean"
    ) {
      throw new BadRequestException("isNetworkHead must be a boolean.");
    }

    if (input.name !== undefined && !input.name.trim()) {
      throw new BadRequestException("Church name cannot be empty.");
    }
    if (input.slug !== undefined) {
      const trimmedSlug = input.slug.trim();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(trimmedSlug)) {
        throw new BadRequestException("A valid organization slug is required.");
      }
      const normalized = trimmedSlug.toLowerCase();
      if (!normalized) {
        throw new BadRequestException("A valid organization slug is required.");
      }
    }
    if (input.contactEmail !== undefined) {
      this.assertValidEmail(input.contactEmail, "Contact email");
    }
    if (
      input.parentOrganizationId !== undefined &&
      input.parentOrganizationId !== null &&
      input.parentOrganizationId.trim() === id
    ) {
      throw new BadRequestException("An organization cannot be its own parent.");
    }
    if (
      input.memberLimitOverride !== undefined &&
      input.memberLimitOverride !== null
    ) {
      this.assertNonNegativeInt(
        input.memberLimitOverride,
        "memberLimitOverride",
      );
    }
    if (
      input.branchLimitOverride !== undefined &&
      input.branchLimitOverride !== null
    ) {
      this.assertNonNegativeInt(
        input.branchLimitOverride,
        "branchLimitOverride",
      );
    }
    if (
      input.trialEndsAt !== undefined &&
      input.trialEndsAt !== null &&
      input.trialEndsAt !== ""
    ) {
      this.assertValidIsoDate(input.trialEndsAt, "trialEndsAt");
    }
    if (
      input.subscriptionEndsAt !== undefined &&
      input.subscriptionEndsAt !== null &&
      input.subscriptionEndsAt !== ""
    ) {
      this.assertValidIsoDate(input.subscriptionEndsAt, "subscriptionEndsAt");
    }

    return this.repository.updateTenant(id, input);
  }

  async updateTenantProfile(id: string, input: UpdateTenantDto) {
    return this.updateTenant(id, input);
  }

  async sendPasswordReset(tenantId: string, dto: SendPasswordResetDto = {}) {
    this.assertPlainObject(dto, "Password reset payload");
    this.assertOptionalString(dto.userId, "userId");
    this.assertOptionalString(dto.email, "Target email");
    this.assertOptionalString(dto.mode, "mode");
    this.assertOptionalString(dto.redirectTo, "redirectTo");

    const mode = dto?.mode || "reset_link";
    if (mode !== "reset_link" && mode !== "temp_password") {
      throw new BadRequestException(
        "Invalid password reset mode. Must be 'reset_link' or 'temp_password'.",
      );
    }

    if (dto?.email !== undefined) {
      if (!dto.email.trim()) {
        throw new BadRequestException("Email cannot be blank when provided.");
      }
      this.assertValidEmail(dto.email, "Target email");
    }

    if (dto?.redirectTo !== undefined) {
      this.assertSafeRedirectTo(dto.redirectTo, undefined, false);
    }

    const context = await this.repository.resolvePasswordResetTarget(tenantId, {
      userId: dto?.userId,
      email: dto?.email,
    });

    if (dto?.redirectTo !== undefined) {
      this.assertSafeRedirectTo(
        dto.redirectTo,
        {
          slug: context.tenant.slug,
          customDomain: context.tenant.customDomain,
        },
        true,
      );
    }

    if (mode === "reset_link") {
      const token = crypto.randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await this.repository.createPasswordResetToken(
        tenantId,
        context.user.id,
        token,
        expiresAt,
        context.tenant.name,
        context.user.email,
      );

      const resetUrl = buildPasswordResetUrl(
        context.tenant.slug,
        token,
        dto?.redirectTo,
        context.tenant.customDomain,
      );

      const emailResult = await this.mailService.sendPasswordResetEmail({
        to: context.user.email,
        tenantName: context.tenant.name,
        slug: context.tenant.slug,
        userName: context.user.name,
        mode: "reset_link",
        resetUrl,
        expiresAt: expiresAt.toISOString(),
        customDomain: context.tenant.customDomain,
      });

      this.repository.addAuditLog?.({
        actorName: "Super Admin",
        actorRole: "SUPER_ADMIN",
        tenantId,
        tenantName: context.tenant.name,
        action: "PASSWORD_RESET_LINK_SENT",
        details: {
          targetUserId: context.user.id,
          recipientEmail: context.user.email,
          mode: "reset_link",
          expiresAt: expiresAt.toISOString(),
          emailSent: emailResult.success,
          ...(emailResult.messageId
            ? { messageId: emailResult.messageId }
            : {}),
          ...(emailResult.error ? { error: emailResult.error } : {}),
        },
        status: emailResult.success ? "SUCCESS" : "WARNING",
      });

      this.logger.log(
        `Password reset link dispatched for ${context.user.email} (${context.tenant.name}): ${
          emailResult.success
            ? "EMAIL SENT"
            : "EMAIL FAILED (" + emailResult.error + ")"
        }`,
      );

      return {
        success: true,
        emailSent: emailResult.success,
        mode: "reset_link" as const,
        recipientEmail: context.user.email,
        email: context.user.email,
        targetUserId: context.user.id,
        userId: context.user.id,
        targetUserName: context.user.name,
        expiresAt: expiresAt.toISOString(),
        messageId: emailResult.messageId,
        error: emailResult.error,
      };
    }

    const plainPassword = this.generateTemporaryPassword();
    const hashedPassword = await hashPassword(plainPassword);

    await this.repository.updateUserPassword(
      tenantId,
      context.user.id,
      hashedPassword,
    );

    const emailResult = await this.mailService.sendPasswordResetEmail({
      to: context.user.email,
      tenantName: context.tenant.name,
      slug: context.tenant.slug,
      userName: context.user.name,
      mode: "temp_password",
      temporaryPassword: plainPassword,
      customDomain: context.tenant.customDomain,
    });

    this.repository.addAuditLog?.({
      actorName: "Super Admin",
      actorRole: "SUPER_ADMIN",
      tenantId,
      tenantName: context.tenant.name,
      action: "STAFF_PASSWORD_RESET",
      details: {
        targetUserId: context.user.id,
        recipientEmail: context.user.email,
        mode: "temp_password",
        emailSent: emailResult.success,
        ...(emailResult.messageId ? { messageId: emailResult.messageId } : {}),
        ...(emailResult.error ? { error: emailResult.error } : {}),
      },
      status: emailResult.success ? "SUCCESS" : "WARNING",
    });

    this.logger.log(
      `Temporary password reset for ${context.user.email} (${context.tenant.name}): ${
        emailResult.success
          ? "EMAIL SENT"
          : "EMAIL FAILED (" + emailResult.error + ")"
      }`,
    );

    return {
      success: true,
      emailSent: emailResult.success,
      mode: "temp_password" as const,
      recipientEmail: context.user.email,
      email: context.user.email,
      targetUserId: context.user.id,
      userId: context.user.id,
      targetUserName: context.user.name,
      sessionsRevoked: true,
      messageId: emailResult.messageId,
      error: emailResult.error,
    };
  }

  async resetUserPassword(tenantId: string, userId: string) {
    return this.sendPasswordReset(tenantId, {
      userId,
      mode: "temp_password",
    });
  }

  async getTenantUsers(tenantId: string) {
    return this.repository.getTenantUsers(tenantId);
  }

  async banTenantUser(
    tenantId: string,
    userId: string,
    dto: BanTenantUserDto,
  ) {
    this.assertPlainObject(dto, "Ban payload");
    if (typeof dto.banned !== "boolean") {
      throw new BadRequestException("banned must be a boolean.");
    }
    this.assertOptionalString(dto.reason, "reason", { allowNull: true });
    this.assertOptionalString(dto.expiresAt, "expiresAt", { allowNull: true });
    if (
      dto.expiresAt !== undefined &&
      dto.expiresAt !== null &&
      dto.expiresAt !== ""
    ) {
      this.assertValidIsoDate(dto.expiresAt, "expiresAt");
    }

    return this.repository.banTenantUser(tenantId, userId, {
      banned: dto.banned,
      reason: dto.reason,
      expiresAt: dto.expiresAt,
    });
  }

  async resetUserPin(tenantId: string, userId: string) {
    const context = await this.repository.getTenantUserContext(
      tenantId,
      userId,
    );
    const pin = this.generatePin();
    const hashedPin = await hashPassword(pin);

    await this.repository.updateUserPin(tenantId, userId, hashedPin);

    const emailResult = await this.mailService.sendPinResetEmail({
      to: context.user.email,
      tenantName: context.tenant.name,
      slug: context.tenant.slug,
      userName: context.user.name,
      pin,
      customDomain: context.tenant.customDomain,
    });

    this.repository.addAuditLog?.({
      actorName: "Super Admin",
      actorRole: "SUPER_ADMIN",
      tenantId,
      tenantName: context.tenant.name,
      action: "STAFF_COUNTER_PIN_RESET",
      details: {
        targetUserId: userId,
        recipientEmail: context.user.email,
        emailSent: emailResult.success,
        ...(emailResult.messageId ? { messageId: emailResult.messageId } : {}),
        ...(emailResult.error ? { error: emailResult.error } : {}),
      },
      status: emailResult.success ? "SUCCESS" : "WARNING",
    });

    this.logger.log(
      `Counter 2 PIN reset for ${context.user.email} (${context.tenant.name}): ${
        emailResult.success
          ? "EMAIL SENT"
          : "EMAIL FAILED (" + emailResult.error + ")"
      }`,
    );

    return {
      success: true,
      emailSent: emailResult.success,
      recipientEmail: context.user.email,
      email: context.user.email,
      userId,
      messageId: emailResult.messageId,
      error: emailResult.error,
    };
  }

  async revokeUserSessions(tenantId: string, userId: string) {
    return this.repository.revokeUserSessions(tenantId, userId);
  }

  async revokeTenantSessions(tenantId: string) {
    return this.repository.revokeTenantSessions(tenantId);
  }

  async createTenantUser(tenantId: string, input: CreateTenantUserDto) {
    this.assertPlainObject(input, "Staff user payload");
    if (input.name !== undefined && typeof input.name !== "string") {
      throw new BadRequestException("Staff name must be a string.");
    }
    if (!input?.name?.trim()) {
      throw new BadRequestException("Staff name is required.");
    }
    if (input.email !== undefined && typeof input.email !== "string") {
      throw new BadRequestException("Staff email must be a string.");
    }
    if (!input?.email?.trim()) {
      throw new BadRequestException("Staff email is required.");
    }
    this.assertValidEmail(input.email, "Staff email");

    this.assertOptionalString(input.role, "role");
    this.assertOptionalString(input.branchId, "branchId", { allowNull: true });
    this.assertOptionalString(input.pin, "pin", { allowNull: true });

    const normalizedRole = (input.role || "TREASURER").trim().toUpperCase();
    if (!VALID_STAFF_ROLES.includes(normalizedRole as any)) {
      throw new BadRequestException(
        `Invalid staff role "${input.role}". Must be one of: ${VALID_STAFF_ROLES.join(", ")}.`,
      );
    }

    let pin: string;
    if (input.pin !== undefined && input.pin !== null && input.pin !== "") {
      if (!/^\d{4}$/.test(input.pin.trim())) {
        throw new BadRequestException("Counter 2 PIN must be a 4-digit code.");
      }
      pin = input.pin.trim();
    } else {
      pin = this.generatePin();
    }

    const plainPassword = this.generateTemporaryPassword();
    const hashedPassword = await hashPassword(plainPassword);
    const hashedPin = await hashPassword(pin);

    const created = await this.repository.createTenantUser(tenantId, {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: normalizedRole,
      branchId: input.branchId?.trim() || undefined,
      hashedPassword,
      pin,
      hashedPin,
    });

    const emailResult = await this.mailService.sendStaffCredentials({
      to: created.user.email,
      tenantName: created.tenant.name,
      slug: created.tenant.slug,
      userName: created.user.name,
      role: created.user.role,
      password: plainPassword,
      pin,
      customDomain: created.tenant.customDomain,
    });

    this.repository.addAuditLog?.({
      actorName: "Super Admin",
      actorRole: "SUPER_ADMIN",
      tenantId: created.tenant.id,
      tenantName: created.tenant.name,
      action: "STAFF_ACCOUNT_CREATED",
      details: {
        userId: created.user.id,
        email: created.user.email,
        recipientEmail: created.user.email,
        role: created.user.role,
        emailSent: emailResult.success,
        ...(emailResult.messageId ? { messageId: emailResult.messageId } : {}),
        ...(emailResult.error ? { error: emailResult.error } : {}),
      },
      status: emailResult.success ? "SUCCESS" : "WARNING",
    });

    this.logger.log(
      `Staff account ${created.user.email} created for ${created.tenant.name}: ${
        emailResult.success
          ? "EMAIL SENT"
          : "EMAIL FAILED (" + emailResult.error + ")"
      }`,
    );

    return {
      user: created.user,
      emailSent: emailResult.success,
      messageId: emailResult.messageId,
      error: emailResult.error,
    };
  }

  async createTenantBranch(tenantId: string, input: CreateTenantBranchDto) {
    this.assertPlainObject(input, "Branch payload");
    if (input.name !== undefined && typeof input.name !== "string") {
      throw new BadRequestException("Branch name must be a string.");
    }
    if (!input?.name?.trim()) {
      throw new BadRequestException("Branch name is required.");
    }
    this.assertOptionalString(input.code, "code");
    if (input.city !== undefined) {
      if (typeof input.city !== "string" || !input.city.trim()) {
        throw new BadRequestException("Branch city is required.");
      }
    }
    this.assertOptionalString(input.address, "address");
    this.assertOptionalString(input.phone, "phone");
    this.assertOptionalString(input.email, "Branch email");
    if (
      input.isMainBranch !== undefined &&
      typeof input.isMainBranch !== "boolean"
    ) {
      throw new BadRequestException("isMainBranch must be a boolean.");
    }
    this.assertOptionalString(input.parentBranchId, "parentBranchId", { allowNull: true });
    if (input.email !== undefined && input.email.trim()) {
      this.assertValidEmail(input.email, "Branch email");
    }
    this.assertOptionalString(input.pastorName, "Pastor name");
    this.assertOptionalString(input.pastorEmail, "Pastor email");
    const pastorEmail = input.pastorEmail?.trim().toLowerCase() || "";
    if (pastorEmail) {
      this.assertValidEmail(pastorEmail, "Pastor email");
    }

    const branch = await this.repository.createTenantBranch(tenantId, input);
    if (!pastorEmail) return branch;

    // Issue the branch pastor's login and email the credentials from the
    // platform SMTP account, exactly like staff-account creation.
    try {
      const result = await this.createTenantUser(tenantId, {
        name: input.pastorName?.trim() || `${branch.name} Pastor`,
        email: pastorEmail,
        role: "PASTOR",
        branchId: branch.id,
      });

      return {
        ...branch,
        pastor: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
        },
        emailSent: result.emailSent,
        emailRecipient: result.user.email,
        messageId: result.messageId,
        ...(result.error ? { error: result.error } : {}),
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        throw new ConflictException(
          `Branch "${branch.name}" was created, but the pastor login could not be issued: ${error.message}`,
        );
      }
      throw error;
    }
  }

  async getTenantBranches(tenantId: string) {
    return this.repository.getTenantBranches(tenantId);
  }

  async updateTenantBranch(
    tenantId: string,
    branchId: string,
    input: UpdateTenantBranchDto,
  ) {
    this.assertPlainObject(input, "Branch update payload");
    this.assertOptionalString(input.name, "Branch name");
    this.assertOptionalString(input.code, "code");
    this.assertOptionalString(input.city, "Branch city");
    this.assertOptionalString(input.address, "address", { allowNull: true });
    this.assertOptionalString(input.phone, "phone", { allowNull: true });
    this.assertOptionalString(input.email, "Branch email", { allowNull: true });
    this.assertOptionalString(input.parentBranchId, "parentBranchId", {
      allowNull: true,
    });

    if (
      input.isMainBranch !== undefined &&
      typeof input.isMainBranch !== "boolean"
    ) {
      throw new BadRequestException("isMainBranch must be a boolean.");
    }
    if (input.isActive !== undefined && typeof input.isActive !== "boolean") {
      throw new BadRequestException("isActive must be a boolean.");
    }

    if (input.name !== undefined && !input.name.trim()) {
      throw new BadRequestException("Branch name cannot be empty.");
    }
    if (input.city !== undefined && !input.city.trim()) {
      throw new BadRequestException("Branch city cannot be empty.");
    }
    if (input.code !== undefined && !input.code.trim()) {
      throw new BadRequestException("Branch code cannot be empty.");
    }
    if (typeof input.email === "string" && input.email.trim()) {
      this.assertValidEmail(input.email, "Branch email");
    }
    if (
      typeof input.parentBranchId === "string" &&
      input.parentBranchId.trim() === branchId
    ) {
      throw new BadRequestException("A branch cannot be its own parent.");
    }

    return this.repository.updateTenantBranch(tenantId, branchId, input);
  }

  async updateTenantStatus(
    id: string,
    status: "ACTIVE" | "SUSPENDED",
    reason?: string,
  ) {
    if (typeof status !== "string" || !VALID_STATUSES.includes(status as any)) {
      throw new BadRequestException("Status must be 'ACTIVE' or 'SUSPENDED'.");
    }
    this.assertOptionalString(reason, "reason", { allowNull: true });
    if (reason !== undefined && reason !== null) {
      const trimmed = reason.trim();
      if (trimmed.length > 500) {
        throw new BadRequestException("Reason must be 500 characters or fewer.");
      }
    }
    return this.repository.updateTenantStatus(id, status, reason);
  }

  async updateTenantPlan(
    id: string,
    plan: "STARTER" | "GROWTH" | "ENTERPRISE",
  ) {
    if (typeof plan !== "string" || !VALID_PLANS.includes(plan as any)) {
      throw new BadRequestException(
        "Subscription plan must be 'STARTER', 'GROWTH', or 'ENTERPRISE'.",
      );
    }
    return this.repository.updateTenantPlan(id, plan);
  }

  async deleteTenant(id: string) {
    return this.repository.deleteTenant(id);
  }

  async restoreTenant(id: string) {
    return this.repository.restoreTenant(id);
  }

  async getMetrics() {
    return this.repository.getMetrics();
  }

  async getAuditLogs(tenantId?: string) {
    return this.repository.getAuditLogs(tenantId);
  }

  async getSubscriptions() {
    return this.repository.getSubscriptions();
  }

  getSettings() {
    return this.repository.getSettings();
  }

  updateSettings(data: UpdateSettingsDto) {
    if (data !== undefined) {
      this.assertPlainObject(data, "Settings payload");
      if (
        data.maintenanceMode !== undefined &&
        typeof data.maintenanceMode !== "boolean"
      ) {
        throw new BadRequestException("maintenanceMode must be a boolean.");
      }
      this.assertOptionalString(data.announcement, "announcement");
    }
    return this.repository.updateSettings(data || {});
  }
}
