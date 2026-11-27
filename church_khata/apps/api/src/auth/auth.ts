import { betterAuth } from "better-auth";
import { admin, organization } from "better-auth/plugins";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { getDb, schema } from "@church-khata/db";
import { eq, and } from "drizzle-orm";
import { extractTenantSlug } from "../common/middleware/session-normalization.middleware";
import {
  buildPasswordResetUrl,
  getSharedMailService,
} from "../modules/admin/services/mail.service";

const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:4000";
const secret =
  process.env.BETTER_AUTH_SECRET ||
  "church-khata-production-secret-replace-in-env-32bytes";
const isProd = process.env.NODE_ENV === "production";

const defaultTrustedOrigins = [
  process.env.FRONTEND_BASE_URL,
  process.env.ADMIN_BASE_URL,
  process.env.MEMBER_BASE_URL,
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "http://*.localhost:3000",
  "http://*.localhost:3001",
  "http://*.localhost:3002",
  "https://*.vercel.app",
].filter(Boolean) as string[];

const getWildcardOrigin = (urlStr: string) => {
  try {
    const url = new URL(urlStr);
    return `${url.protocol}//*.${url.host}`;
  } catch {
    return "";
  }
};

const wildcardOrigins = defaultTrustedOrigins
  .map(getWildcardOrigin)
  .filter(Boolean);

const extraTrustedOrigins = (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const extraWildcards = extraTrustedOrigins
  .map(getWildcardOrigin)
  .filter(Boolean);

const rootDomain = (process.env.ROOT_DOMAIN ?? "").toLowerCase().trim();
const rootDomainOrigins = rootDomain
  ? [`https://${rootDomain}`, `https://*.${rootDomain}`]
  : [];

const trustedOrigins = [
  ...new Set([
    ...defaultTrustedOrigins,
    ...wildcardOrigins,
    ...extraTrustedOrigins,
    ...extraWildcards,
    ...rootDomainOrigins,
  ]),
];

const cookieDomain = process.env.BETTER_AUTH_COOKIE_DOMAIN?.trim() || "";

export function extractTenantFromContext(context: any): string | null {
  const headers = context?.headers || context?.request?.headers;
  if (!headers) return null;

  const getHeader = (name: string): string | null => {
    if (typeof headers.get === "function") {
      return headers.get(name);
    }
    return headers[name] || headers[name.toLowerCase()] || null;
  };

  const rawTenant = getHeader("x-tenant-slug") || getHeader("x-tenant-id");
  if (rawTenant && rawTenant !== "default" && rawTenant !== "default-tenant") {
    return rawTenant.trim();
  }

  const host =
    getHeader("x-tenant-host") ||
    getHeader("x-forwarded-host") ||
    getHeader("host") ||
    "";

  let slug = extractTenantSlug(host);
  if (slug) return slug;

  const origin = getHeader("origin") || "";
  if (origin) {
    try {
      slug = extractTenantSlug(new URL(origin).host);
      if (slug) return slug;
    } catch {}
  }

  const referer = getHeader("referer") || "";
  if (referer) {
    try {
      const refUrl = new URL(referer);
      const queryTenant = refUrl.searchParams.get("tenant");
      if (queryTenant && queryTenant !== "default" && queryTenant !== "default-tenant") {
        return queryTenant.trim();
      }
      slug = extractTenantSlug(refUrl.host);
      if (slug) return slug;
    } catch {}
  }

  return null;
}

export const auth: any = betterAuth({
  secret,
  baseURL,
  trustedOrigins,
  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema,
  }),
  databaseHooks: {
    session: {
      create: {
        before: async (sessionData, context) => {
          const tenantSlug = extractTenantFromContext(context);
          if (tenantSlug && tenantSlug !== "default" && tenantSlug !== "default-tenant") {
            const db = getDb();
            const normalized = tenantSlug.toLowerCase().trim();
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalized);

            let targetOrg = await db.query.organization.findFirst({
              where: isUuid
                ? eq(schema.organization.id, normalized)
                : eq(schema.organization.slug, normalized),
            });

            if (!targetOrg && !isUuid && normalized === "head") {
              targetOrg = await db.query.organization.findFirst({
                where: eq(schema.organization.slug, "grace"),
              });
            }

            if (!targetOrg) {
              throw new APIError("UNAUTHORIZED", {
                message: `Church organization '${tenantSlug}' not found. Access denied.`,
              });
            }

            const userRecord = await db.query.user.findFirst({
              where: eq(schema.user.id, sessionData.userId),
            });

            if (!userRecord) {
              throw new APIError("UNAUTHORIZED", {
                message: "User account not found.",
              });
            }

            const roles = String(userRecord.role || "")
              .split(",")
              .map((r) => r.trim().toLowerCase())
              .filter(Boolean);
            const isSuperAdmin = roles.some(
              (r) => r === "super_admin" || r === "superadmin",
            );

            if (!targetOrg.isActive && !isSuperAdmin) {
              const metadata = (targetOrg.metadata || {}) as Record<
                string,
                unknown
              >;
              throw new APIError("UNAUTHORIZED", {
                message: metadata.archivedAt
                  ? `Church organization '${targetOrg.name || targetOrg.slug}' has been archived and is no longer active.`
                  : `Church organization '${targetOrg.name || targetOrg.slug}' is currently suspended. Please contact Church Khata support.`,
              });
            }

            if (isSuperAdmin) {
              return {
                data: {
                  activeOrganizationId: targetOrg.id,
                },
              };
            }

            // 1. Direct match: user's primary organizationId
            let isAuthorized = userRecord.organizationId === targetOrg.id;

            // 2. Direct membership: churchMember record in targetOrg
            if (!isAuthorized) {
              const membership = await db.query.churchMember.findFirst({
                where: and(
                  eq(schema.churchMember.userId, sessionData.userId),
                  eq(schema.churchMember.organizationId, targetOrg.id),
                ),
              });
              if (membership) {
                isAuthorized = true;
              }
            }

            // 3. Network Head oversight: If targetOrg has a parentOrganizationId (branch church),
            // check if user belongs to parent organization in a leadership oversight role
            if (!isAuthorized && targetOrg.parentOrganizationId) {
              const parentMembership = await db.query.churchMember.findFirst({
                where: and(
                  eq(schema.churchMember.userId, sessionData.userId),
                  eq(schema.churchMember.organizationId, targetOrg.parentOrganizationId),
                ),
              });

              const isParentLeadership =
                (userRecord.organizationId === targetOrg.parentOrganizationId || !!parentMembership) &&
                (userRecord.role === "CHURCH_HEAD" ||
                  userRecord.role === "PASTOR" ||
                  userRecord.role === "admin" ||
                  userRecord.role === "owner" ||
                  parentMembership?.role === "owner" ||
                  parentMembership?.role === "admin");

              if (isParentLeadership) {
                isAuthorized = true;
              }
            }

            if (!isAuthorized) {
              throw new APIError("UNAUTHORIZED", {
                message: `This account does not belong to the church organization '${targetOrg.name || targetOrg.slug}'. Access denied.`,
              });
            }

            return {
              data: {
                activeOrganizationId: targetOrg.id,
              },
            };
          }

          // No explicit tenant targeted: check user's primary organizationId status for non-super-admins
          const db = getDb();
          const userRecord = await db.query.user.findFirst({
            where: eq(schema.user.id, sessionData.userId),
          });
          if (userRecord) {
            const roles = String(userRecord.role || "")
              .split(",")
              .map((r) => r.trim().toLowerCase())
              .filter(Boolean);
            const isSuperAdmin = roles.some(
              (r) => r === "super_admin" || r === "superadmin",
            );

            if (!isSuperAdmin && userRecord.organizationId) {
              const primaryOrg = await db.query.organization.findFirst({
                where: eq(schema.organization.id, userRecord.organizationId),
              });
              if (primaryOrg && !primaryOrg.isActive) {
                const metadata = (primaryOrg.metadata || {}) as Record<
                  string,
                  unknown
                >;
                throw new APIError("UNAUTHORIZED", {
                  message: metadata.archivedAt
                    ? `Church organization '${primaryOrg.name || primaryOrg.slug}' has been archived and is no longer active.`
                    : `Church organization '${primaryOrg.name || primaryOrg.slug}' is currently suspended. Please contact Church Khata support.`,
                });
              }
            } else if (!isSuperAdmin && !userRecord.organizationId) {
              const memberships = await db
                .select({
                  name: schema.organization.name,
                  slug: schema.organization.slug,
                  isActive: schema.organization.isActive,
                  metadata: schema.organization.metadata,
                })
                .from(schema.churchMember)
                .innerJoin(
                  schema.organization,
                  eq(schema.churchMember.organizationId, schema.organization.id),
                )
                .where(eq(schema.churchMember.userId, sessionData.userId));

              if (
                memberships.length > 0 &&
                !memberships.some((m) => m.isActive)
              ) {
                const blockedOrg = memberships[0];
                const metadata = (blockedOrg.metadata || {}) as Record<
                  string,
                  unknown
                >;
                throw new APIError("UNAUTHORIZED", {
                  message: metadata.archivedAt
                    ? `Church organization '${blockedOrg.name || blockedOrg.slug}' has been archived and is no longer active.`
                    : `Church organization '${blockedOrg.name || blockedOrg.slug}' is currently suspended. Please contact Church Khata support.`,
                });
              }
            }

            if (userRecord.organizationId) {
              return {
                data: {
                  activeOrganizationId: userRecord.organizationId,
                },
              };
            }
          }

          return;
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    resetPasswordTokenExpiresIn: 3600,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url, token }) => {
      const db = getDb();
      let org:
        | {
            id: string;
            name: string;
            slug: string;
            customDomain: string | null;
          }
        | undefined;

      const userRecord = await db.query.user.findFirst({
        where: eq(schema.user.id, user.id),
      });

      if (userRecord?.organizationId) {
        org = await db.query.organization.findFirst({
          where: eq(schema.organization.id, userRecord.organizationId),
        });
      } else {
        const membership = await db.query.churchMember.findFirst({
          where: eq(schema.churchMember.userId, user.id),
        });
        if (membership) {
          org = await db.query.organization.findFirst({
            where: eq(schema.organization.id, membership.organizationId),
          });
        }
      }

      let callbackUrl: string | undefined;
      try {
        const parsed = new URL(url);
        const cb = parsed.searchParams.get("callbackURL");
        if (cb) {
          callbackUrl = cb;
        }
      } catch {
        // Use default portal reset URL
      }

      const resetUrl = buildPasswordResetUrl(
        org?.slug || null,
        token,
        callbackUrl,
        org?.customDomain || null,
      );

      const mailService = getSharedMailService();
      const result = await mailService.sendPasswordResetEmail({
        to: user.email,
        tenantName: org?.name || "Church Khata",
        slug: org?.slug || "",
        userName: user.name || user.email,
        mode: "reset_link",
        resetUrl,
        expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
        customDomain: org?.customDomain || null,
      });

      if (!result.success) {
        console.warn(
          `[auth] sendResetPassword email dispatch failed for ${user.email}: ${result.error}`,
        );
      }
    },
    onPasswordReset: async ({ user }) => {
      const db = getDb();
      await db
        .update(schema.user)
        .set({ needsPasswordChange: false, updatedAt: new Date() })
        .where(eq(schema.user.id, user.id));
    },
  },
  user: {
    additionalFields: {
      needsPasswordChange: {
        type: "boolean",
        required: false,
        defaultValue: false,
      },
      pinHash: {
        type: "string",
        required: false,
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
    },
  },
  advanced: {
    database: {
      generateId: "uuid",
    },
    defaultCookieAttributes: {
      sameSite:
        (process.env.BETTER_AUTH_SAME_SITE as "lax" | "strict" | "none") ||
        (isProd ? "none" : "lax"),
      secure: isProd,
    },
    crossSubDomainCookies: {
      enabled: Boolean(cookieDomain),
      ...(cookieDomain ? { domain: cookieDomain } : {}),
    },
  },
  plugins: [
    organization({
      schema: {
        member: {
          modelName: "churchMember",
        },
      },
    }),
    admin(),
  ],
});
