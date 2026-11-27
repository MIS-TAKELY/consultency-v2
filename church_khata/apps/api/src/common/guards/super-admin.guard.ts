import {
  Injectable,
  CanActivate,
  ExecutionContext,
  Inject,
  Optional,
  UnauthorizedException,
  ForbiddenException,
} from "@nestjs/common";
import { fromNodeHeaders } from "better-auth/node";
import { BETTER_AUTH } from "../../auth/auth.module";
import { auth } from "../../auth/auth";

@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(
    @Optional()
    @Inject(BETTER_AUTH)
    private readonly authInstance: any = auth,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp?.()
      ? context.switchToHttp().getRequest()
      : (context as any);

    const headers =
      request?.headers instanceof Headers
        ? request.headers
        : fromNodeHeaders(request?.headers || {});

    let sessionResult: any = null;
    try {
      sessionResult = await this.authInstance?.api?.getSession?.({ headers });
    } catch {
      sessionResult = null;
    }

    if (!sessionResult?.user) {
      throw new UnauthorizedException(
        "Authentication required. Please sign in as a Super Admin.",
      );
    }

    if (sessionResult.user.banned === true) {
      throw new ForbiddenException("Forbidden: account is banned.");
    }

    const roles = String(sessionResult.user.role || "")
      .split(",")
      .map((r) => r.trim().toLowerCase())
      .filter(Boolean);

    const isSuperAdmin = roles.some(
      (r) => r === "super_admin" || r === "superadmin",
    );

    if (!isSuperAdmin) {
      throw new ForbiddenException(
        "Forbidden: Super Admin privileges required.",
      );
    }

    if (request) {
      request.user = sessionResult.user;
      request.session = sessionResult.session;
    }

    return true;
  }
}
