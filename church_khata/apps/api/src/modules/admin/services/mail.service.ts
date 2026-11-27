import { Injectable, Logger } from "@nestjs/common";
import nodemailer, { Transporter } from "nodemailer";

export interface SendTenantCredentialsOptions {
  to: string;
  tenantName: string;
  slug: string;
  userId: string;
  password: string;
  pin: string;
  loginUrl?: string;
  customDomain?: string | null;
}

export interface SendPasswordResetOptions {
  to: string;
  tenantName: string;
  slug: string;
  userName: string;
  mode?: "reset_link" | "temp_password";
  resetUrl?: string;
  expiresAt?: string | Date;
  temporaryPassword?: string;
  loginUrl?: string;
  customDomain?: string | null;
}

export interface SendPinResetOptions {
  to: string;
  tenantName: string;
  slug: string;
  userName: string;
  pin: string;
  customDomain?: string | null;
}

export interface SendStaffCredentialsOptions {
  to: string;
  tenantName: string;
  slug: string;
  userName: string;
  role: string;
  password: string;
  pin: string;
  loginUrl?: string;
  customDomain?: string | null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function resolveTenantBaseUrl(
  slug?: string | null,
  customDomain?: string | null,
): string {
  const cleanDomain = customDomain?.trim().replace(/\/+$/, "");
  if (cleanDomain) {
    if (/^https?:\/\//i.test(cleanDomain)) {
      return cleanDomain;
    }
    const isLocalHost =
      cleanDomain.includes("localhost") ||
      cleanDomain.includes("127.0.0.1") ||
      cleanDomain.includes("::1");
    return `${isLocalHost ? "http" : "https"}://${cleanDomain}`;
  }

  const normalizedSlug = slug?.trim();
  const configuredBase = (
    process.env.NEXT_PUBLIC_CHURCH_URL ||
    process.env.CHURCH_PORTAL_URL ||
    process.env.FRONTEND_BASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  if (configuredBase) {
    try {
      const parsed = new URL(configuredBase);
      if (!normalizedSlug) {
        return `${parsed.protocol}//${parsed.host}`;
      }
      if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
        return `${parsed.protocol}//${normalizedSlug}.${parsed.host}`;
      }
      if (!parsed.hostname.startsWith(`${normalizedSlug}.`)) {
        return `${parsed.protocol}//${normalizedSlug}.${parsed.host}`;
      }
      return `${parsed.protocol}//${parsed.host}`;
    } catch {
      return configuredBase;
    }
  }

  const rootDomain = (process.env.ROOT_DOMAIN || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");

  if (rootDomain) {
    return normalizedSlug
      ? `https://${normalizedSlug}.${rootDomain}`
      : `https://${rootDomain}`;
  }

  return normalizedSlug
    ? `http://${normalizedSlug}.localhost:3002`
    : "http://localhost:3002";
}

export function buildTenantPortalUrl(
  slug?: string | null,
  path = "/login",
  customDomain?: string | null,
): string {
  const baseUrl = resolveTenantBaseUrl(slug, customDomain);
  if (!path) {
    return baseUrl;
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl}${normalizedPath}`;
}

export function getTenantPortalUrl(
  slug?: string | null,
  customDomain?: string | null,
  path = "/login",
): string {
  return buildTenantPortalUrl(slug, path, customDomain);
}

export function getTrustedRedirectOrigins(
  slug?: string | null,
  customDomain?: string | null,
): string[] {
  const origins = new Set<string>();

  const addOrigin = (candidate?: string | null) => {
    if (!candidate) return;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        origins.add(parsed.origin.toLowerCase());
      }
    } catch {
      // ignore invalid configured URL
    }
  };

  addOrigin(resolveTenantBaseUrl(slug, customDomain));
  if (customDomain?.trim()) {
    addOrigin(resolveTenantBaseUrl(null, customDomain));
  }
  addOrigin(process.env.NEXT_PUBLIC_CHURCH_URL?.trim());
  addOrigin(process.env.CHURCH_PORTAL_URL?.trim());
  addOrigin(process.env.FRONTEND_BASE_URL?.trim());
  addOrigin(process.env.BETTER_AUTH_URL?.trim());

  return Array.from(origins);
}

export function isTrustedRedirectOrigin(
  parsedUrl: URL,
  slug?: string | null,
  customDomain?: string | null,
): boolean {
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return false;
  }
  if (parsedUrl.username || parsedUrl.password) {
    return false;
  }

  const originLower = parsedUrl.origin.toLowerCase();
  const trustedOrigins = getTrustedRedirectOrigins(slug, customDomain);
  if (trustedOrigins.includes(originLower)) {
    return true;
  }

  const rootDomain = (process.env.ROOT_DOMAIN || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "")
    .toLowerCase();

  if (rootDomain) {
    const rootHostOnly = rootDomain.split(":")[0];
    const isLocalRoot =
      rootHostOnly === "localhost" || rootHostOnly.endsWith(".localhost");
    const allowedProtocol =
      parsedUrl.protocol === "https:" ||
      (isLocalRoot && parsedUrl.protocol === "http:");
    if (allowedProtocol) {
      const targetHostname = parsedUrl.hostname.toLowerCase();
      const targetHost = parsedUrl.host.toLowerCase();
      if (rootDomain.includes(":")) {
        if (targetHost === rootDomain || targetHost.endsWith(`.${rootDomain}`)) {
          return true;
        }
      } else if (
        targetHostname === rootHostOnly ||
        targetHostname.endsWith(`.${rootHostOnly}`)
      ) {
        return true;
      }
    }
  }

  return false;
}

export function validateRedirectTo(
  redirectTo: string,
  options?: {
    slug?: string | null;
    customDomain?: string | null;
    checkOrigin?: boolean;
  },
): { valid: true; normalized: string } | { valid: false; reason: string } {
  if (typeof redirectTo !== "string") {
    return { valid: false, reason: "redirectTo must be a string." };
  }
  if (/[\u0000-\u001F\u007F]/.test(redirectTo) || redirectTo.includes("\\")) {
    return {
      valid: false,
      reason:
        "redirectTo must be a relative path or an http(s) URL without backslashes or control characters.",
    };
  }

  const clean = redirectTo.trim();
  if (!clean) {
    return { valid: true, normalized: "" };
  }
  if (/\s/.test(clean)) {
    return {
      valid: false,
      reason: "redirectTo must be a relative path or an http(s) URL without whitespace.",
    };
  }

  if (clean.startsWith("/")) {
    if (clean.startsWith("//") || clean.startsWith("/\\") || clean.includes("\\")) {
      return {
        valid: false,
        reason: "redirectTo must be a safe relative path or an http(s) URL.",
      };
    }
    try {
      const parsedRelative = new URL(clean, "https://safe.local");
      if (parsedRelative.origin !== "https://safe.local") {
        return {
          valid: false,
          reason: "redirectTo must be a safe relative path or an http(s) URL.",
        };
      }
      return { valid: true, normalized: clean };
    } catch {
      return {
        valid: false,
        reason: "redirectTo must be a safe relative path or an http(s) URL.",
      };
    }
  }

  try {
    const parsed = new URL(clean);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      parsed.username ||
      parsed.password
    ) {
      return {
        valid: false,
        reason: "redirectTo must be a relative path or an http(s) URL.",
      };
    }
    if (
      options?.checkOrigin !== false &&
      !isTrustedRedirectOrigin(parsed, options?.slug, options?.customDomain)
    ) {
      return {
        valid: false,
        reason:
          "redirectTo must be a safe relative path or a trusted tenant http(s) URL.",
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      reason: "redirectTo must be a relative path or an http(s) URL.",
    };
  }
}

export function buildPasswordResetUrl(
  slug: string | null | undefined,
  token: string,
  redirectTo?: string,
  customDomain?: string | null,
): string {
  const baseUrl = resolveTenantBaseUrl(slug, customDomain);
  let targetUrl = `${baseUrl}/reset-password`;

  if (typeof redirectTo === "string" && redirectTo.trim()) {
    const validated = validateRedirectTo(redirectTo, {
      slug,
      customDomain,
      checkOrigin: true,
    });
    if (validated.valid && validated.normalized) {
      if (validated.normalized.startsWith("/")) {
        targetUrl = `${baseUrl}${validated.normalized}`;
      } else {
        targetUrl = validated.normalized;
      }
    }
  }

  try {
    const parsed = new URL(targetUrl);
    parsed.searchParams.set("token", token);
    return parsed.toString();
  } catch {
    const separator = targetUrl.includes("?") ? "&" : "?";
    return `${targetUrl}${separator}token=${encodeURIComponent(token)}`;
  }
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  private initTransporter() {
    const user = process.env.SMTP_USER || "mailitttome@gmail.com";
    const pass = process.env.SMTP_PASS || "cqxaeszfinflvqot";
    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT) || 465;
    const secure = process.env.SMTP_SECURE === "true" || port === 465;

    try {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
      this.logger.log(`SMTP transport initialized for ${host}:${port} (${user})`);
    } catch (err: any) {
      this.logger.error(
        `Failed to initialize SMTP transporter: ${err.message}`,
        err.stack,
      );
      this.transporter = null;
    }
  }

  async sendTenantCredentials(options: SendTenantCredentialsOptions): Promise<{
    success: boolean;
    messageId?: string;
    error?: string;
  }> {
    const {
      to,
      tenantName,
      slug,
      userId,
      password,
      pin,
      loginUrl,
      customDomain,
    } = options;
    const portalBase = resolveTenantBaseUrl(slug, customDomain);
    const displayHost = portalBase.replace(/^https?:\/\//i, "");
    const targetUrl =
      loginUrl || buildTenantPortalUrl(slug, "/login", customDomain);

    const subject = `Welcome to Church Khata — Your Access Credentials for ${tenantName}`;

    const textContent = `
Welcome to Church Khata!

Your new church tenant organization "${tenantName}" has been successfully provisioned.

==================================================
CHURCH KHATA ACCESS CREDENTIALS
==================================================
Church / Ministry:  ${tenantName}
Tenant Subdomain:   ${slug}
Portal Login URL:   ${targetUrl}

USER ID (Email):    ${userId}
TEMPORARY PASSWORD: ${password}
COUNTER 2 PIN:      ${pin}
==================================================

SECURITY INSTRUCTIONS:
1. Navigate to your church login portal: ${targetUrl}
2. Enter your User ID and the temporary password above.
   Tip: Click the eye icon inside the password field to verify your input.
3. For accounting compliance, keep your Counter 2 PIN confidential for two-person offering verifications.

Blessings,
Church Khata Operations Team
Support: ${process.env.SMTP_USER || "mailitttome@gmail.com"}
`.trim();

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Welcome to Church Khata</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; color: #0F172A; margin: 0; padding: 24px 0; }
    .container { max-width: 580px; margin: 0 auto; background: #FFFFFF; border-radius: 12px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: #4F46E5; padding: 28px 32px; color: #FFFFFF; }
    .header h1 { margin: 0 0 6px 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .header p { margin: 0; font-size: 13px; opacity: 0.9; }
    .content { padding: 32px; }
    .lead { font-size: 14px; line-height: 1.6; color: #334155; margin-bottom: 24px; }
    .card { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 20px; margin-bottom: 24px; }
    .card-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B; margin-bottom: 16px; border-bottom: 1px solid #E2E8F0; padding-bottom: 8px; }
    .credential-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .credential-label { font-size: 13px; color: #64748B; }
    .credential-value { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; font-weight: 600; color: #0F172A; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 4px; padding: 4px 10px; }
    .action-button { display: inline-block; background: #4F46E5; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 6px; text-align: center; margin-top: 8px; }
    .notice { font-size: 12px; line-height: 1.5; color: #64748B; border-left: 3px solid #4F46E5; padding-left: 12px; margin-top: 24px; }
    .footer { padding: 20px 32px; background: #F1F5F9; border-top: 1px solid #E2E8F0; font-size: 11px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Church Khata Operations</h1>
      <p>Tenant Onboarding &amp; Account Provisioning</p>
    </div>
    <div class="content">
      <p class="lead">
        Your new church tenant organization <strong>${escapeHtml(tenantName)}</strong> has been successfully provisioned on Church Khata.
      </p>

      <div class="card">
        <div class="card-title">Account Access Credentials</div>
        <div class="credential-row">
          <span class="credential-label">Portal Domain:</span>
          <span class="credential-value">${escapeHtml(displayHost)}</span>
        </div>
        <div class="credential-row">
          <span class="credential-label">User ID (Email):</span>
          <span class="credential-value">${escapeHtml(userId)}</span>
        </div>
        <div class="credential-row">
          <span class="credential-label">Temporary Password:</span>
          <span class="credential-value">${escapeHtml(password)}</span>
        </div>
        <div class="credential-row">
          <span class="credential-label">Verifier PIN (Dual-Control):</span>
          <span class="credential-value">${escapeHtml(pin)}</span>
        </div>
      </div>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${escapeHtml(targetUrl)}" class="action-button" style="color: #ffffff;">Sign in to Church Portal</a>
      </div>

      <div class="notice">
        <strong>Security Notice:</strong> An eye toggle icon is available on the password input field to verify your input. For accounting security compliance, keep your Counter 2 PIN confidential.
      </div>
    </div>
    <div class="footer">
      Church Khata Multi-Tenant Church Management &amp; Accounting System<br />
      Contact Support: ${escapeHtml(process.env.SMTP_USER || "mailitttome@gmail.com")}
    </div>
  </div>
</body>
</html>
`.trim();

    return this.dispatch({ to, subject, text: textContent, html: htmlContent });
  }

  async sendPasswordResetEmail(options: SendPasswordResetOptions): Promise<{
    success: boolean;
    messageId?: string;
    error?: string;
  }> {
    const {
      to,
      tenantName,
      slug,
      userName,
      mode,
      resetUrl,
      expiresAt,
      temporaryPassword,
      loginUrl,
      customDomain,
    } = options;

    const resolvedMode =
      mode || (resetUrl && !temporaryPassword ? "reset_link" : "temp_password");

    if (resolvedMode === "reset_link") {
      const targetResetUrl =
        resetUrl ||
        buildTenantPortalUrl(slug, "/reset-password", customDomain);
      const expiryLabel = expiresAt
        ? new Date(expiresAt).toUTCString()
        : "1 hour from dispatch";
      const subject = `Church Khata — Password Reset Link for ${tenantName}`;

      const textContent = `
Hello ${userName},

A password reset was requested for your Church Khata account at "${tenantName}".

==================================================
PASSWORD RESET LINK
==================================================
User ID (Email): ${to}
Reset URL:       ${targetResetUrl}
Expires At:      ${expiryLabel} (valid for 1 hour)
==================================================

Click or open the reset URL above to choose a new password.
If you did not request this reset, you can safely ignore this message or contact Church Khata support.

Blessings,
Church Khata Operations Team
`.trim();

      const htmlContent = this.wrapEmail(
        "Password Reset Link",
        `
          <p class="lead">Hello <strong>${escapeHtml(userName)}</strong>,</p>
          <p class="lead">A password reset was requested for your Church Khata account at <strong>${escapeHtml(tenantName)}</strong>.</p>
          <div class="card">
            <div class="card-title">Password Reset Request</div>
            <div class="credential-row">
              <span class="credential-label">User ID (Email):</span>
              <span class="credential-value">${escapeHtml(to)}</span>
            </div>
            <div class="credential-row">
              <span class="credential-label">Link Expiry:</span>
              <span class="credential-value">${escapeHtml(expiryLabel)} (1 hour)</span>
            </div>
          </div>
          <div style="text-align:center;margin:24px 0;">
            <a href="${escapeHtml(targetResetUrl)}" class="action-button" style="color:#ffffff;">Reset Password</a>
          </div>
          <p class="lead" style="font-size:12px;color:#64748B;word-break:break-all;">
            Or copy and paste this URL into your browser:<br />
            <a href="${escapeHtml(targetResetUrl)}" style="color:#4F46E5;">${escapeHtml(targetResetUrl)}</a>
          </p>
          <div class="notice">
            <strong>Security Notice:</strong> This password reset link expires in 1 hour and can only be used once.
          </div>
        `,
      );

      return this.dispatch({ to, subject, text: textContent, html: htmlContent });
    }

    const targetUrl =
      loginUrl || buildTenantPortalUrl(slug, "/login", customDomain);
    const subject = `Church Khata — Password Reset for ${tenantName}`;

    const textContent = `
Hello ${userName},

A Super Admin has reset your Church Khata password for "${tenantName}".

==================================================
PASSWORD RESET CREDENTIALS
==================================================
User ID (Email):    ${to}
Temporary Password: ${temporaryPassword || ""}
Portal Login URL:   ${targetUrl}
==================================================

For security, all of your existing sessions have been signed out. You will be
prompted to choose a new password after signing in.

If you did not request this reset, contact Church Khata support immediately.

Blessings,
Church Khata Operations Team
`.trim();

    const htmlContent = this.wrapEmail(
      "Password Reset",
      `
        <p class="lead">Hello <strong>${escapeHtml(userName)}</strong>,</p>
        <p class="lead">A Super Admin has reset your Church Khata password for <strong>${escapeHtml(tenantName)}</strong>.</p>
        <div class="card">
          <div class="card-title">Temporary Access Credentials</div>
          <div class="credential-row">
            <span class="credential-label">User ID (Email):</span>
            <span class="credential-value">${escapeHtml(to)}</span>
          </div>
          <div class="credential-row">
            <span class="credential-label">Temporary Password:</span>
            <span class="credential-value">${escapeHtml(temporaryPassword || "")}</span>
          </div>
        </div>
        <div style="text-align:center;margin:24px 0;">
          <a href="${escapeHtml(targetUrl)}" class="action-button" style="color:#ffffff;">Sign in to Church Portal</a>
        </div>
        <div class="notice">
          <strong>Security Notice:</strong> All existing sessions were signed out. You will be prompted to choose a new password after signing in.
        </div>
      `,
    );

    return this.dispatch({ to, subject, text: textContent, html: htmlContent });
  }

  async sendPinResetEmail(options: SendPinResetOptions): Promise<{
    success: boolean;
    messageId?: string;
    error?: string;
  }> {
    const { to, tenantName, slug, userName, pin, customDomain } = options;
    const targetUrl = buildTenantPortalUrl(slug, "/login", customDomain);
    const subject = `Church Khata — Counter 2 PIN Reset for ${tenantName}`;

    const textContent = `
Hello ${userName},

A Super Admin has issued a new Counter 2 verifier PIN for your Church Khata
account at "${tenantName}".

==================================================
NEW COUNTER 2 PIN
==================================================
User ID (Email): ${to}
Verifier PIN:    ${pin}
Portal Login:    ${targetUrl}
==================================================

Keep this PIN confidential. It is used to co-verify offerings and cash counts
under the two-person dual-control policy.

Blessings,
Church Khata Operations Team
`.trim();

    const htmlContent = this.wrapEmail(
      "Counter 2 PIN Reset",
      `
        <p class="lead">Hello <strong>${escapeHtml(userName)}</strong>,</p>
        <p class="lead">A Super Admin has issued a new Counter 2 verifier PIN for <strong>${escapeHtml(tenantName)}</strong>.</p>
        <div class="card">
          <div class="card-title">New Verifier PIN</div>
          <div class="credential-row">
            <span class="credential-label">User ID (Email):</span>
            <span class="credential-value">${escapeHtml(to)}</span>
          </div>
          <div class="credential-row">
            <span class="credential-label">Counter 2 PIN:</span>
            <span class="credential-value">${escapeHtml(pin)}</span>
          </div>
        </div>
        <div class="notice">
          <strong>Security Notice:</strong> Keep this PIN confidential. It is used to co-verify offerings and cash counts under the two-person dual-control policy.
        </div>
      `,
    );

    return this.dispatch({ to, subject, text: textContent, html: htmlContent });
  }

  async sendStaffCredentials(options: SendStaffCredentialsOptions): Promise<{
    success: boolean;
    messageId?: string;
    error?: string;
  }> {
    const {
      to,
      tenantName,
      slug,
      userName,
      role,
      password,
      pin,
      loginUrl,
      customDomain,
    } = options;
    const targetUrl =
      loginUrl || buildTenantPortalUrl(slug, "/login", customDomain);
    const subject = `Church Khata — Staff Account Created for ${tenantName}`;

    const textContent = `
Hello ${userName},

A Super Admin has created a staff account for you at "${tenantName}" on Church Khata.

==================================================
STAFF ACCESS CREDENTIALS
==================================================
Role:               ${role}
User ID (Email):    ${to}
Temporary Password: ${password}
Counter 2 PIN:      ${pin}
Portal Login URL:   ${targetUrl}
==================================================

You will be prompted to choose a new password after your first sign in.

Blessings,
Church Khata Operations Team
`.trim();

    const htmlContent = this.wrapEmail(
      "Staff Account Created",
      `
        <p class="lead">Hello <strong>${escapeHtml(userName)}</strong>,</p>
        <p class="lead">A Super Admin has created a staff account for you at <strong>${escapeHtml(tenantName)}</strong> on Church Khata.</p>
        <div class="card">
          <div class="card-title">Staff Access Credentials</div>
          <div class="credential-row">
            <span class="credential-label">Role:</span>
            <span class="credential-value">${escapeHtml(role)}</span>
          </div>
          <div class="credential-row">
            <span class="credential-label">User ID (Email):</span>
            <span class="credential-value">${escapeHtml(to)}</span>
          </div>
          <div class="credential-row">
            <span class="credential-label">Temporary Password:</span>
            <span class="credential-value">${escapeHtml(password)}</span>
          </div>
          <div class="credential-row">
            <span class="credential-label">Counter 2 PIN:</span>
            <span class="credential-value">${escapeHtml(pin)}</span>
          </div>
        </div>
        <div style="text-align:center;margin:24px 0;">
          <a href="${escapeHtml(targetUrl)}" class="action-button" style="color:#ffffff;">Sign in to Church Portal</a>
        </div>
      `,
    );

    return this.dispatch({ to, subject, text: textContent, html: htmlContent });
  }

  private wrapEmail(title: string, bodyHtml: string): string {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; color: #0F172A; margin: 0; padding: 24px 0; }
    .container { max-width: 580px; margin: 0 auto; background: #FFFFFF; border-radius: 12px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background: #4F46E5; padding: 28px 32px; color: #FFFFFF; }
    .header h1 { margin: 0 0 6px 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .header p { margin: 0; font-size: 13px; opacity: 0.9; }
    .content { padding: 32px; }
    .lead { font-size: 14px; line-height: 1.6; color: #334155; margin: 0 0 16px 0; }
    .card { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 20px; margin: 24px 0; }
    .card-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B; margin-bottom: 16px; border-bottom: 1px solid #E2E8F0; padding-bottom: 8px; }
    .credential-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 12px; }
    .credential-label { font-size: 13px; color: #64748B; }
    .credential-value { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; font-weight: 600; color: #0F172A; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 4px; padding: 4px 10px; word-break: break-all; }
    .action-button { display: inline-block; background: #4F46E5; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 6px; text-align: center; }
    .notice { font-size: 12px; line-height: 1.5; color: #64748B; border-left: 3px solid #4F46E5; padding-left: 12px; margin-top: 24px; }
    .footer { padding: 20px 32px; background: #F1F5F9; border-top: 1px solid #E2E8F0; font-size: 11px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Church Khata Operations</h1>
      <p>Tenant Account Security</p>
    </div>
    <div class="content">
      ${bodyHtml}
    </div>
    <div class="footer">
      Church Khata Multi-Tenant Church Management &amp; Accounting System<br />
      Contact Support: ${escapeHtml(process.env.SMTP_USER || "mailitttome@gmail.com")}
    </div>
  </div>
</body>
</html>
`.trim();
  }

  private async dispatch(options: {
    to: string;
    subject: string;
    text: string;
    html: string;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const { to, subject, text, html } = options;
    const fromAddress =
      process.env.SMTP_FROM ||
      `Church Khata Operations <${process.env.SMTP_USER || "mailitttome@gmail.com"}>`;

    if (!this.transporter) {
      this.initTransporter();
    }

    if (!this.transporter) {
      this.logger.warn(
        `SMTP transporter not ready. Email to ${to} was not sent.`,
      );
      return { success: false, error: "SMTP transporter not initialized" };
    }

    try {
      const info = await this.transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        text,
        html,
      });

      this.logger.log(
        `Email "${subject}" dispatched to ${to} (Message ID: ${info.messageId})`,
      );
      return { success: true, messageId: info.messageId };
    } catch (err: any) {
      this.logger.error(
        `Failed to send email to ${to}: ${err.message}`,
        err.stack,
      );
      return { success: false, error: err.message };
    }
  }
}

let sharedMailServiceInstance: MailService | null = null;

export function getSharedMailService(): MailService {
  if (!sharedMailServiceInstance) {
    sharedMailServiceInstance = new MailService();
  }
  return sharedMailServiceInstance;
}
