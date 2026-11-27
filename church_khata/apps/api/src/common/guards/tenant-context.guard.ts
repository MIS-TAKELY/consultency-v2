import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from "@nestjs/common";

@Injectable()
export class TenantContextGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp?.()
      ? context.switchToHttp().getRequest()
      : (context as any);

    if (request?.crossTenantSessionRejected) {
      throw new ForbiddenException("Forbidden: session does not belong to the target church organization");
    }

    const hostHeader = request?.headers?.["x-forwarded-host"] || request?.headers?.["host"] || "";
    let hostSlug: string | null = null;
    if (typeof hostHeader === "string" && hostHeader.includes(".localhost")) {
      const parts = hostHeader.split(":")[0].split(".");
      if (parts.length >= 2 && parts[0] !== "localhost" && parts[0] !== "www") {
        hostSlug = parts[0];
      }
    }

    // Extract tenant_id from header, host subdomain, or JWT/session payload
    const rawTenantId = request?.headers?.["x-tenant-id"];
    const tenantSlug = request?.headers?.["x-tenant-slug"];
    const tenantId =
      (rawTenantId && rawTenantId !== "default-tenant" ? rawTenantId : null) ||
      (tenantSlug && tenantSlug !== "default-tenant" ? tenantSlug : null) ||
      hostSlug ||
      rawTenantId ||
      request?.session?.activeOrganizationId ||
      "default-tenant";

    if (!tenantId) {
      return false;
    }

    const branchId =
      request?.headers?.["x-branch-id"] ||
      request?.query?.branchId ||
      "default-branch";

    // Attach to request scope
    if (request) {
      request.tenantId = tenantId;
      request.branchId = branchId;
    }
    return true;
  }
}
