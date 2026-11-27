import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Headers,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  InternalServerErrorException,
  HttpException,
} from "@nestjs/common";
import { fromNodeHeaders } from "better-auth/node";
import { BETTER_AUTH } from "../../auth/auth.module";
import { TenantContextGuard } from "../../common/guards/tenant-context.guard";
import { resolveTenantOrganization } from "../../common/utils/resolve-tenant";
import { AdminService } from "../admin/services/admin.service";
import {
  AdminRepository,
  formatAndSortBranches,
} from "../admin/repositories/admin.repository";
import { CreateTenantBranchDto } from "../admin/dto/create-tenant-branch.dto";
import { UpdateTenantBranchDto } from "../admin/dto/update-tenant-branch.dto";
import { ConfigureBranchReportGrantDto } from "./dto/configure-branch-report-grant.dto";
import { BranchReportsService } from "./branch-reports.service";
import { DRIZZLE_DB, DrizzleDb } from "../../database/drizzle.provider";
import { schema } from "@church-khata/db";
import { and, asc, desc, eq, sql } from "drizzle-orm";

const ALLOWED_LEADERSHIP_ROLES = new Set([
  "CHURCH_HEAD",
  "PASTOR",
  "OWNER",
  "ADMIN",
  "SUPER_ADMIN",
  "SUPERADMIN",
]);

const RESTRICTED_ROLES = new Set(["BRANCH_HEAD", "TREASURER", "MEMBER"]);

/**
 * Roles that may decide what their own church unit shares. A branch head is
 * deliberately allowed here (unlike branch administration) because report
 * sharing is a per-unit decision, not head-church control.
 */
const BRANCH_REPORT_ROLES = new Set([
  "CHURCH_HEAD",
  "PASTOR",
  "OWNER",
  "ADMIN",
  "BRANCH_HEAD",
  "SUPER_ADMIN",
  "SUPERADMIN",
]);

@Controller("api/v1/branches")
@UseGuards(TenantContextGuard)
export class BranchesController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminRepository: AdminRepository,
    @Optional()
    @Inject(DRIZZLE_DB)
    private readonly db?: DrizzleDb,
    @Optional()
    @Inject(BETTER_AUTH)
    private readonly authInstance?: any,
    @Optional()
    private readonly branchReportsService?: BranchReportsService,
  ) {}

  private parseRoles(roleValue: unknown): string[] {
    return String(roleValue || "")
      .split(",")
      .map((r) => r.trim().toUpperCase())
      .filter(Boolean);
  }

  private async authorizeChurchLeadership(
    req: any,
    tenantId: string,
    headerUserRole?: string,
  ): Promise<string> {
    let effectiveTenantId = req?.tenantId || tenantId || "default-tenant";

    if (this.authInstance) {
      const headers =
        typeof (req?.headers as any)?.get === "function"
          ? req.headers
          : fromNodeHeaders(req?.headers || {});

      let sessionResult: any = null;
      try {
        sessionResult = await this.authInstance?.api?.getSession?.({ headers });
      } catch {
        sessionResult = null;
      }

      if (!sessionResult?.user) {
        throw new UnauthorizedException(
          "Authentication required. Please sign in as Church leadership.",
        );
      }

      const hasUserQuery =
        typeof (this.db as any)?.query?.user?.findFirst === "function";
      const dbUser = hasUserQuery
        ? await (this.db as any).query.user.findFirst({
            where: eq(schema.user.id, sessionResult.user.id),
            columns: { organizationId: true, role: true, banned: true },
          })
        : undefined;

      if (hasUserQuery && !dbUser) {
        throw new UnauthorizedException(
          "Authentication required. User account not found.",
        );
      }

      if (sessionResult.user.banned === true || dbUser?.banned === true) {
        throw new ForbiddenException("Forbidden: account is banned.");
      }

      const effectiveUserOrgId: string | null = hasUserQuery
        ? (dbUser.organizationId ?? null)
        : (sessionResult.user.organizationId ?? null);
      const effectiveUserRoleSource = hasUserQuery
        ? (dbUser.role ?? sessionResult.user.role)
        : sessionResult.user.role;

      const sessionOrgId =
        sessionResult.session?.activeOrganizationId || effectiveUserOrgId;
      if (effectiveTenantId === "default-tenant" && sessionOrgId) {
        effectiveTenantId = sessionOrgId;
      }

      const resolved = await resolveTenantOrganization(this.db, effectiveTenantId);
      const orgId = resolved.organizationId;

      const userRoles = this.parseRoles(effectiveUserRoleSource);
      const isSuperAdmin = userRoles.some(
        (r) => r === "SUPER_ADMIN" || r === "SUPERADMIN",
      );

      if (!isSuperAdmin) {
        const isPrimaryOrg = effectiveUserOrgId === orgId;
        let isOrgMember = isPrimaryOrg;
        let scopedRoles: string[] = isPrimaryOrg ? [...userRoles] : [];
        let memberHasRestrictedRole = false;

        if (this.db) {
          const membership = await this.db.query.churchMember.findFirst({
            where: and(
              eq(schema.churchMember.userId, sessionResult.user.id),
              eq(schema.churchMember.organizationId, orgId),
            ),
          });
          if (membership) {
            isOrgMember = true;
            const memberRoles = this.parseRoles(membership.role);
            memberHasRestrictedRole = memberRoles.some((r) =>
              RESTRICTED_ROLES.has(r),
            );
            scopedRoles = isPrimaryOrg
              ? [...userRoles, ...memberRoles]
              : memberRoles;
          } else if (!isPrimaryOrg) {
            const targetOrg = await this.db.query.organization.findFirst({
              where: eq(schema.organization.id, orgId),
            });
            if (targetOrg?.parentOrganizationId) {
              const parentOrgId = targetOrg.parentOrganizationId;
              const parentMembership = await this.db.query.churchMember.findFirst({
                where: and(
                  eq(schema.churchMember.userId, sessionResult.user.id),
                  eq(schema.churchMember.organizationId, parentOrgId),
                ),
              });
              const isPrimaryParentOrg = effectiveUserOrgId === parentOrgId;
              const parentMemberRoles = this.parseRoles(parentMembership?.role);
              const belongsToParent =
                isPrimaryParentOrg || Boolean(parentMembership);

              if (belongsToParent) {
                const parentCandidateRoles = isPrimaryParentOrg
                  ? [...userRoles, ...parentMemberRoles]
                  : parentMemberRoles;
                const parentUserHasLeadership =
                  isPrimaryParentOrg &&
                  userRoles.some((r) => ALLOWED_LEADERSHIP_ROLES.has(r));
                const parentHasRestrictedUserRole =
                  isPrimaryParentOrg &&
                  userRoles.some((r) => RESTRICTED_ROLES.has(r)) &&
                  !parentUserHasLeadership;
                const parentHasRestrictedMemberRole = parentMemberRoles.some(
                  (r) => RESTRICTED_ROLES.has(r),
                );
                const parentHasLeadership =
                  !parentHasRestrictedUserRole &&
                  !parentHasRestrictedMemberRole &&
                  parentCandidateRoles.some((r) =>
                    ALLOWED_LEADERSHIP_ROLES.has(r),
                  );

                if (parentHasLeadership) {
                  isOrgMember = true;
                  scopedRoles = parentCandidateRoles;
                }
              }
            }
          }
        } else {
          const knownUserOrgs = [
            sessionResult.session?.activeOrganizationId,
            effectiveUserOrgId,
          ].filter(Boolean);
          if (knownUserOrgs.length > 0 && !knownUserOrgs.includes(orgId)) {
            isOrgMember = false;
          } else {
            isOrgMember = true;
            scopedRoles = [...userRoles];
          }
        }

        if (!isOrgMember) {
          throw new ForbiddenException(
            "Forbidden: you do not belong to the target church organization.",
          );
        }

        const hasPrimaryUserLeadershipRole =
          isPrimaryOrg &&
          userRoles.some((r) => ALLOWED_LEADERSHIP_ROLES.has(r));
        const hasExplicitRestrictedPrimaryUserRole =
          isPrimaryOrg &&
          userRoles.some((r) => RESTRICTED_ROLES.has(r)) &&
          !hasPrimaryUserLeadershipRole;
        const hasLeadershipRole =
          !hasExplicitRestrictedPrimaryUserRole &&
          !memberHasRestrictedRole &&
          scopedRoles.some((r) => ALLOWED_LEADERSHIP_ROLES.has(r));

        if (!hasLeadershipRole) {
          throw new ForbiddenException(
            "Forbidden: only Head Church leadership (CHURCH_HEAD) can manage branches or छोरी मण्डली.",
          );
        }
      }

      return orgId;
    }

    const rawHeaders: Record<string, any> = req?.headers || {};
    const cookieHeader = String(
      typeof rawHeaders.get === "function"
        ? rawHeaders.get("cookie") || ""
        : rawHeaders.cookie || rawHeaders.Cookie || "",
    );
    const authHeader = String(
      typeof rawHeaders.get === "function"
        ? rawHeaders.get("authorization") || ""
        : rawHeaders.authorization || rawHeaders.Authorization || "",
    );

    if (
      cookieHeader.includes("better-auth.session_token") ||
      authHeader.trim().length > 0
    ) {
      throw new UnauthorizedException(
        "Authentication service unavailable to verify session credentials.",
      );
    }

    if (process.env.NODE_ENV === "production") {
      throw new UnauthorizedException(
        "Authentication required in production.",
      );
    }

    const resolved = await resolveTenantOrganization(this.db, effectiveTenantId);

    if (headerUserRole !== undefined) {
      const normalizedHeaderRoles = this.parseRoles(headerUserRole);
      const isAllowed = normalizedHeaderRoles.some((r) =>
        ALLOWED_LEADERSHIP_ROLES.has(r),
      );
      if (!isAllowed) {
        throw new ForbiddenException(
          "Forbidden: only Head Church leadership (CHURCH_HEAD) can manage branches or छोरी मण्डली.",
        );
      }
    }

    return resolved.organizationId;
  }

  @Get()
  async getBranches(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Req() req?: any,
  ) {
    let effectiveTenantId = req?.tenantId || tenantId || "default-tenant";

    if (
      this.authInstance &&
      effectiveTenantId === "default-tenant" &&
      req?.headers
    ) {
      try {
        const headers =
          typeof (req.headers as any)?.get === "function"
            ? req.headers
            : fromNodeHeaders(req.headers);
        const sessionResult = await this.authInstance?.api?.getSession?.({
          headers,
        });
        let sessionOrgId =
          sessionResult?.session?.activeOrganizationId ||
          sessionResult?.user?.organizationId;
        if (
          !sessionOrgId &&
          sessionResult?.user?.id &&
          typeof (this.db as any)?.query?.user?.findFirst === "function"
        ) {
          const dbUser = await (this.db as any).query.user.findFirst({
            where: eq(schema.user.id, sessionResult.user.id),
            columns: { organizationId: true },
          });
          sessionOrgId = dbUser?.organizationId ?? undefined;
        }
        if (sessionOrgId) {
          effectiveTenantId = sessionOrgId;
        }
      } catch {
        // Ignore session lookup errors on branch listing
      }
    }

    if (this.db) {
      try {
        const resolved = await resolveTenantOrganization(
          this.db,
          effectiveTenantId,
        );
        const rows = await this.db
          .select()
          .from(schema.branch)
          .where(eq(schema.branch.organizationId, resolved.organizationId))
          .orderBy(
            desc(schema.branch.isMainBranch),
            sql`${schema.branch.parentBranchId} ASC NULLS FIRST`,
            asc(schema.branch.name),
          );

        return formatAndSortBranches(resolved.organizationId, rows);
      } catch (err: any) {
        if (err instanceof HttpException) {
          throw err;
        }
        const pgCode = err?.code || err?.cause?.code;
        const pgMsg = `${err?.message || ""} ${err?.cause?.message || ""}`;
        if (
          pgCode === "22P02" ||
          /invalid input syntax for type uuid/i.test(pgMsg)
        ) {
          throw new NotFoundException(
            `Tenant organization '${effectiveTenantId}' not found`,
          );
        }
        throw new InternalServerErrorException(
          `Failed to load branches: ${err?.message || "Database error"}`,
        );
      }
    }

    try {
      if (typeof this.adminService?.getTenantBranches === "function") {
        return await this.adminService.getTenantBranches(effectiveTenantId);
      }
      const detail = await this.adminRepository.getTenantDetail(effectiveTenantId);
      return formatAndSortBranches(effectiveTenantId, detail.branches || []);
    } catch (err: any) {
      if (err instanceof HttpException) {
        throw err;
      }
      return [];
    }
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createBranch(
    @Body() body: CreateTenantBranchDto,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-user-role") userRole?: string,
    @Req() req?: any,
  ) {
    const orgId = await this.authorizeChurchLeadership(req, tenantId, userRole);
    return await this.adminService.createTenantBranch(orgId, body);
  }

  @Patch(":branchId")
  async updateBranch(
    @Param("branchId") branchId: string,
    @Body() body: UpdateTenantBranchDto,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-user-role") userRole?: string,
    @Req() req?: any,
  ) {
    const orgId = await this.authorizeChurchLeadership(req, tenantId, userRole);
    return await this.adminService.updateTenantBranch(orgId, branchId, body);
  }

  /**
   * Resolves who is acting and for which church unit, using the verified session
   * and the staff membership record — never a client-supplied branch header.
   */
  private async resolveReportActor(
    req: any,
    tenantId: string,
    headerUserRole?: string,
  ): Promise<{
    organizationId: string;
    actingBranchId: string | null;
    verified: boolean;
  }> {
    const effectiveTenantId = req?.tenantId || tenantId || "default-tenant";
    const resolved = await resolveTenantOrganization(this.db, effectiveTenantId);
    const organizationId = resolved.organizationId;

    if (!this.authInstance) {
      if (process.env.NODE_ENV === "production") {
        throw new UnauthorizedException(
          "Authentication service unavailable to verify session credentials.",
        );
      }
      const roles = this.parseRoles(headerUserRole);
      if (!roles.some((role) => BRANCH_REPORT_ROLES.has(role))) {
        throw new ForbiddenException(
          "Forbidden: only church unit leadership can manage report sharing.",
        );
      }
      return { organizationId, actingBranchId: null, verified: false };
    }

    const headers =
      typeof (req?.headers as any)?.get === "function"
        ? req.headers
        : fromNodeHeaders(req?.headers || {});
    let sessionResult: any = null;
    try {
      sessionResult = await this.authInstance?.api?.getSession?.({ headers });
    } catch {
      sessionResult = null;
    }
    if (!sessionResult?.user?.id) {
      throw new UnauthorizedException(
        "Authentication required. Please sign in to manage report sharing.",
      );
    }

    const userId = sessionResult.user.id;
    const hasUserQuery =
      typeof (this.db as any)?.query?.user?.findFirst === "function";
    const dbUser = hasUserQuery
      ? await (this.db as any).query.user.findFirst({
          where: eq(schema.user.id, userId),
          columns: { organizationId: true, role: true, banned: true },
        })
      : undefined;
    if (hasUserQuery && !dbUser) {
      throw new UnauthorizedException(
        "Authentication required. User account not found.",
      );
    }
    if (sessionResult.user.banned === true || dbUser?.banned === true) {
      throw new ForbiddenException("Forbidden: account is banned.");
    }

    const primaryOrgId: string | null = hasUserQuery
      ? (dbUser.organizationId ?? null)
      : (sessionResult.user.organizationId ?? null);
    const isPrimaryOrg = primaryOrgId === organizationId;
    const membership = this.db
      ? await this.db.query.churchMember.findFirst({
          where: and(
            eq(schema.churchMember.userId, userId),
            eq(schema.churchMember.organizationId, organizationId),
          ),
        })
      : null;

    if (!membership && !isPrimaryOrg) {
      throw new ForbiddenException(
        "Forbidden: you do not belong to the target church organization.",
      );
    }

    const roles = [
      ...(isPrimaryOrg
        ? this.parseRoles(dbUser?.role ?? sessionResult.user.role)
        : []),
      ...this.parseRoles(membership?.role),
    ];
    if (!roles.some((role) => BRANCH_REPORT_ROLES.has(role))) {
      throw new ForbiddenException(
        "Forbidden: only church unit leadership can manage report sharing.",
      );
    }

    let actingBranchId: string | null = null;
    const assignedBranchId = (membership as any)?.branchId ?? null;
    if (assignedBranchId) {
      actingBranchId = assignedBranchId;
    } else if (this.db) {
      const mainBranch = await this.db.query.branch.findFirst({
        where: and(
          eq(schema.branch.organizationId, organizationId),
          eq(schema.branch.isMainBranch, true),
        ),
      });
      actingBranchId = mainBranch?.id ?? null;
    }

    if (!actingBranchId) {
      throw new ForbiddenException(
        "Forbidden: no church unit is assigned to this account.",
      );
    }

    if (this.db) {
      const actingBranch = await this.db.query.branch.findFirst({
        where: and(
          eq(schema.branch.id, actingBranchId),
          eq(schema.branch.organizationId, organizationId),
        ),
      });
      if (!actingBranch || actingBranch.isActive === false) {
        throw new ForbiddenException(
          "Forbidden: assigned church unit is unknown or inactive.",
        );
      }
    }

    return { organizationId, actingBranchId, verified: true };
  }

  /**
   * Resolves the church unit the request may act for. When the session is verified
   * the acting unit comes from the server; a conflicting client header is rejected
   * instead of being honoured.
   */
  private async resolveReportBranchScope(
    req: any,
    tenantId: string,
    headerUserRole: string | undefined,
    headerBranchId: string | undefined,
    action: string,
  ): Promise<{ organizationId: string; actingBranchId: string }> {
    const actor = await this.resolveReportActor(req, tenantId, headerUserRole);
    const headerScope = String(req?.branchId || headerBranchId || "").trim();
    const usableHeaderScope =
      headerScope && headerScope !== "default-branch" ? headerScope : null;

    if (
      actor.verified &&
      usableHeaderScope &&
      usableHeaderScope !== actor.actingBranchId
    ) {
      throw new ForbiddenException(
        "Forbidden: requested church unit does not match your assigned church unit.",
      );
    }

    const actingBranchId = actor.actingBranchId || usableHeaderScope;
    if (!actingBranchId) {
      throw new ForbiddenException(
        `Forbidden: ${action} requires a church unit scope.`,
      );
    }

    return { organizationId: actor.organizationId, actingBranchId };
  }

  @Patch(":branchId/report-grant")
  async configureReportGrant(
    @Param("branchId") branchId: string,
    @Body() body: ConfigureBranchReportGrantDto,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-user-role") userRole?: string,
    @Headers("x-branch-id") headerBranchId?: string,
    @Req() req?: any,
  ) {
    const { organizationId, actingBranchId } = await this.resolveReportBranchScope(
      req,
      tenantId,
      userRole,
      headerBranchId,
      "report sharing",
    );
    if (actingBranchId !== branchId) {
      throw new ForbiddenException(
        "Forbidden: a church unit can only configure its own report sharing.",
      );
    }
    if (!this.branchReportsService) {
      throw new InternalServerErrorException("Report sharing service unavailable.");
    }
    return await this.branchReportsService.configureGrant(
      organizationId,
      branchId,
      body,
    );
  }

  @Get(":branchId/report-grant")
  async getReportGrantConfiguration(
    @Param("branchId") branchId: string,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-user-role") userRole?: string,
    @Headers("x-branch-id") headerBranchId?: string,
    @Req() req?: any,
  ) {
    const { organizationId, actingBranchId } = await this.resolveReportBranchScope(
      req,
      tenantId,
      userRole,
      headerBranchId,
      "report sharing",
    );
    if (actingBranchId !== branchId) {
      throw new ForbiddenException(
        "Forbidden: a church unit can only read its own report sharing settings.",
      );
    }
    if (!this.branchReportsService) {
      throw new InternalServerErrorException("Report sharing service unavailable.");
    }
    return await this.branchReportsService.getGrantConfiguration(
      organizationId,
      branchId,
    );
  }

  @Get(":sourceBranchId/shared-report")
  async getSharedReport(
    @Param("sourceBranchId") sourceBranchId: string,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-user-role") userRole?: string,
    @Headers("x-branch-id") headerBranchId?: string,
    @Req() req?: any,
  ) {
    const { organizationId, actingBranchId } = await this.resolveReportBranchScope(
      req,
      tenantId,
      userRole,
      headerBranchId,
      "reading a shared report",
    );
    if (!this.branchReportsService) {
      throw new InternalServerErrorException("Report sharing service unavailable.");
    }
    return await this.branchReportsService.getSharedReport(
      organizationId,
      sourceBranchId,
      actingBranchId,
    );
  }
}
