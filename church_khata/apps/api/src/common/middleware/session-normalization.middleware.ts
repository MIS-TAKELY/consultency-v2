import { Request, Response, NextFunction } from "express";
import { getDb, schema } from "@church-khata/db";
import { and, eq, gt, ilike, inArray } from "drizzle-orm";

export function extractTenantSlug(hostname: string): string | null {
  const normalized = (hostname || "").toLowerCase().trim().split(":")[0];
  if (
    !normalized ||
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "[::1]"
  ) {
    return null;
  }

  // IPv4 addresses are host IPs, not tenant subdomains
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(normalized)) {
    return null;
  }

  const rootDomain = (process.env.ROOT_DOMAIN || "").toLowerCase().trim();
  if (rootDomain) {
    if (normalized === rootDomain) return null;
    if (normalized.endsWith("." + rootDomain)) {
      const sub = normalized.slice(0, -(rootDomain.length + 1)) || null;
      if (sub === "www" || sub === "admin" || sub === "api") return null;
      return sub;
    }
  }

  if (normalized.endsWith(".localhost")) {
    const sub = normalized.replace(/\.localhost$/, "") || null;
    if (sub === "www" || sub === "admin" || sub === "api" || sub === "app") return null;
    return sub;
  }

  const parts = normalized.split(".");
  // e.g., "grace.church-khata.hamroguruba.com.np" or "grace.localhost"
  if (parts.length >= 2 && parts[0] !== "www" && parts[0] !== "admin" && parts[0] !== "api" && parts[0] !== "app") {
    return parts[0];
  }
  return null;
}

export async function sessionNormalizationMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const rawCookie = req.headers.cookie;
    if (!rawCookie || !rawCookie.includes("better-auth.session_token")) {
      return next();
    }

    const cookieParts = rawCookie.split(";").map((p) => p.trim());
    const sessionTokens: string[] = [];
    const otherCookies: string[] = [];

    for (const part of cookieParts) {
      const eqIdx = part.indexOf("=");
      if (eqIdx !== -1) {
        const key = part.slice(0, eqIdx).trim();
        const val = part.slice(eqIdx + 1).trim();
        if (key === "better-auth.session_token") {
          sessionTokens.push(val);
        } else if (key !== "better-auth.session_data") {
          otherCookies.push(`${key}=${val}`);
        }
      }
    }

    if (sessionTokens.length === 0) {
      return next();
    }

    const hostHeader = (
      req.headers["x-forwarded-host"] ||
      req.headers["x-tenant-host"] ||
      req.headers.host ||
      ""
    ) as string;
    const hostname = hostHeader.split(":")[0];
    const headerSlug = (req.headers["x-tenant-slug"] || req.headers["x-tenant-id"]) as string | undefined;
    const normalizedHeaderSlug =
      headerSlug && headerSlug !== "default" && headerSlug !== "default-tenant"
        ? headerSlug.trim()
        : null;
    const tenantSlug = extractTenantSlug(hostname) || normalizedHeaderSlug;
    const reqUrl = req.originalUrl || req.path || req.url || "";
    const isAdminRoute = reqUrl.startsWith("/api/v1/admin");

    let chosenToken: string | null = sessionTokens[sessionTokens.length - 1];
    const rawTokens = sessionTokens.map((t) => decodeURIComponent(t).split(".")[0]);

    try {
      const db = getDb();

      if (tenantSlug) {
        const normalizedSlug = tenantSlug.toLowerCase().trim();
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalizedSlug);

        let targetOrg = await db.query.organization.findFirst({
          where: isUuid
            ? eq(schema.organization.id, normalizedSlug)
            : eq(schema.organization.slug, normalizedSlug),
        });

        if (!targetOrg && !isUuid && normalizedSlug === "head") {
          targetOrg = await db.query.organization.findFirst({
            where: eq(schema.organization.slug, "grace"),
          });
        }

        if (!targetOrg) {
          chosenToken = null;
          (req as any).crossTenantSessionRejected = true;
        } else if (!targetOrg.isActive && !isAdminRoute) {
          // Reject sessions targeting a suspended/archived tenant outside Super Admin routes
          chosenToken = null;
          (req as any).crossTenantSessionRejected = true;
        } else {
          // 1. Direct membership or primary organizationId match
          const candidateSessions = await db
            .select({
              token: schema.session.token,
              activeOrgId: schema.session.activeOrganizationId,
              sessionId: schema.session.id,
              userId: schema.session.userId,
              userOrgId: schema.user.organizationId,
              userRole: schema.user.role,
            })
            .from(schema.session)
            .innerJoin(schema.user, eq(schema.session.userId, schema.user.id))
            .where(
              and(
                inArray(schema.session.token, rawTokens),
                gt(schema.session.expiresAt, new Date()),
              ),
            );

          let matchedSession: (typeof candidateSessions)[number] | undefined;
          let matchedIsSuperAdmin = false;

          for (const candidate of candidateSessions) {
            const roles = String(candidate.userRole || "")
              .split(",")
              .map((r) => r.trim().toLowerCase())
              .filter(Boolean);
            const isSuperAdmin = roles.some(
              (r) => r === "super_admin" || r === "superadmin",
            );

            if (isSuperAdmin) {
              matchedSession = candidate;
              matchedIsSuperAdmin = true;
              break;
            }
            if (!targetOrg.isActive) {
              continue;
            }
            if (candidate.userOrgId === targetOrg.id) {
              matchedSession = candidate;
              break;
            }
            const membership = await db.query.churchMember.findFirst({
              where: and(
                eq(schema.churchMember.userId, candidate.userId),
                eq(schema.churchMember.organizationId, targetOrg.id),
              ),
            });
            if (membership) {
              matchedSession = candidate;
              break;
            }
            if (targetOrg.parentOrganizationId) {
              const parentMembership = await db.query.churchMember.findFirst({
                where: and(
                  eq(schema.churchMember.userId, candidate.userId),
                  eq(schema.churchMember.organizationId, targetOrg.parentOrganizationId),
                ),
              });
              const isParentLeadership =
                (candidate.userOrgId === targetOrg.parentOrganizationId || !!parentMembership) &&
                (candidate.userRole === "CHURCH_HEAD" ||
                  candidate.userRole === "PASTOR" ||
                  candidate.userRole === "admin" ||
                  candidate.userRole === "owner" ||
                  parentMembership?.role === "owner" ||
                  parentMembership?.role === "admin");
              if (isParentLeadership) {
                matchedSession = candidate;
                break;
              }
            }
          }

          if (matchedSession) {
            const found = sessionTokens.find((t) =>
              decodeURIComponent(t).startsWith(matchedSession!.token),
            );
            if (found) {
              chosenToken = found;
            }
            if (!matchedIsSuperAdmin && matchedSession.activeOrgId !== targetOrg.id) {
              await db
                .update(schema.session)
                .set({
                  activeOrganizationId: targetOrg.id,
                  updatedAt: new Date(),
                })
                .where(eq(schema.session.id, matchedSession.sessionId));
            }
          } else {
            // Session tokens presented do not belong to targetOrg — strip unauthorized token
            chosenToken = null;
            (req as any).crossTenantSessionRejected = true;
          }
        }
      } else {
        if (sessionTokens.length > 1) {
          const [matchedAdmin] = await db
            .select({ token: schema.session.token })
            .from(schema.session)
            .innerJoin(schema.user, eq(schema.session.userId, schema.user.id))
            .where(
              and(
                inArray(schema.session.token, rawTokens),
                ilike(schema.user.role, "%admin%"),
                gt(schema.session.expiresAt, new Date()),
              ),
            )
            .limit(1);

          if (matchedAdmin) {
            const found = sessionTokens.find((t) =>
              decodeURIComponent(t).startsWith(matchedAdmin.token),
            );
            if (found) {
              chosenToken = found;
            }
          }
        }

        const chosenRawToken = chosenToken
          ? decodeURIComponent(chosenToken).split(".")[0]
          : null;
        if (chosenRawToken) {
          const [sessionInfo] = await db
            .select({
              userId: schema.session.userId,
              activeOrgId: schema.session.activeOrganizationId,
              userOrgId: schema.user.organizationId,
              userRole: schema.user.role,
            })
            .from(schema.session)
            .innerJoin(schema.user, eq(schema.session.userId, schema.user.id))
            .where(
              and(
                eq(schema.session.token, chosenRawToken),
                gt(schema.session.expiresAt, new Date()),
              ),
            )
            .limit(1);

          if (sessionInfo) {
            const roles = String(sessionInfo.userRole || "")
              .split(",")
              .map((r) => r.trim().toLowerCase())
              .filter(Boolean);
            const isSuperAdmin = roles.some(
              (r) => r === "super_admin" || r === "superadmin",
            );
            if (!isSuperAdmin) {
              const orgId = sessionInfo.activeOrgId || sessionInfo.userOrgId;
              if (orgId) {
                const org = await db.query.organization.findFirst({
                  where: eq(schema.organization.id, orgId),
                });
                if (org && !org.isActive) {
                  chosenToken = null;
                  (req as any).crossTenantSessionRejected = true;
                }
              } else {
                const memberships = await db
                  .select({
                    isActive: schema.organization.isActive,
                  })
                  .from(schema.churchMember)
                  .innerJoin(
                    schema.organization,
                    eq(schema.churchMember.organizationId, schema.organization.id),
                  )
                  .where(eq(schema.churchMember.userId, sessionInfo.userId));

                if (
                  memberships.length > 0 &&
                  !memberships.some((m) => m.isActive)
                ) {
                  chosenToken = null;
                  (req as any).crossTenantSessionRejected = true;
                }
              }
            }
          }
        }
      }
    } catch {
      // Fallback to chosenToken if database is unreachable or during unit tests
    }

    req.headers.cookie = chosenToken
      ? [`better-auth.session_token=${chosenToken}`, ...otherCookies].join("; ")
      : otherCookies.join("; ");

    return next();
  } catch (err) {
    console.error("Session cookie normalization error:", err);
    return next();
  }
}
