import { existsSync, readdirSync, readFileSync } from "fs";
import { resolve } from "path";

export const REPO_ROOT = resolve(import.meta.dir, "../../..");

export const M2_ARTIFACT_PATHS = {
  tenantDetailPage: "apps/admin/app/tenants/[id]/page.tsx",
  tenantComponentsDir: "apps/admin/components/tenants",
  adminLoginPage: "apps/admin/app/login/page.tsx",
  adminMiddleware: "apps/admin/middleware.ts",
  churchResetPasswordPage: "apps/church/app/reset-password/page.tsx",
  removedDrawer: "apps/admin/components/tenant-manage-drawer.tsx",
  adminDashboardPage: "apps/admin/app/page.tsx",
  adminTenantsPage: "apps/admin/app/tenants/page.tsx",
  adminApiClient: "apps/admin/lib/api-client.ts",
  portalUrlHelper: "apps/admin/lib/portal-url.ts",
  churchLoginForm: "apps/church/components/login-form.tsx",
  mailService: "apps/api/src/modules/admin/services/mail.service.ts",
} as const;

export function repoPath(relativePath: string): string {
  return resolve(REPO_ROOT, relativePath);
}

export function repoFileExists(relativePath: string): boolean {
  return existsSync(repoPath(relativePath));
}

export function readRepoFile(relativePath: string): string {
  return readFileSync(repoPath(relativePath), "utf8");
}

export interface RepoSourceFile {
  relativePath: string;
  content: string;
}

/**
 * Collects apps/admin/app/tenants/[id]/page.tsx together with all modular
 * components under apps/admin/components/tenants/*.tsx (recursively).
 */
export function readTenantWorkspaceSources(): {
  combined: string;
  files: RepoSourceFile[];
} {
  const files: RepoSourceFile[] = [];
  if (repoFileExists(M2_ARTIFACT_PATHS.tenantDetailPage)) {
    files.push({
      relativePath: M2_ARTIFACT_PATHS.tenantDetailPage,
      content: readRepoFile(M2_ARTIFACT_PATHS.tenantDetailPage),
    });
  }

  const componentsRoot = repoPath(M2_ARTIFACT_PATHS.tenantComponentsDir);
  if (existsSync(componentsRoot)) {
    const walkDir = (absDir: string, relPrefix: string) => {
      for (const entry of readdirSync(absDir, { withFileTypes: true })) {
        const nextAbs = resolve(absDir, entry.name);
        const nextRel = `${relPrefix}/${entry.name}`;
        if (entry.isDirectory()) {
          walkDir(nextAbs, nextRel);
        } else if (entry.isFile() && /\.(tsx?|jsx?)$/.test(entry.name)) {
          files.push({
            relativePath: nextRel,
            content: readFileSync(nextAbs, "utf8"),
          });
        }
      }
    };
    walkDir(componentsRoot, M2_ARTIFACT_PATHS.tenantComponentsDir);
  }

  return {
    combined: files.map((f) => f.content).join("\n\n"),
    files,
  };
}

/**
 * Resolves getTenantPortalUrl from apps/admin/lib/portal-url.ts OR
 * apps/admin/lib/api-client.ts without coupling to a single file layout.
 */
export async function resolveTenantPortalUrlHelper(): Promise<
  (slug: string, customDomain?: string | null) => string
> {
  const candidates = [
    M2_ARTIFACT_PATHS.portalUrlHelper,
    M2_ARTIFACT_PATHS.adminApiClient,
  ];
  for (const relPath of candidates) {
    if (!repoFileExists(relPath)) continue;
    const mod = await importRepoModule<{
      getTenantPortalUrl?: (slug: string, customDomain?: string | null) => string;
    }>(relPath);
    if (typeof mod.getTenantPortalUrl === "function") {
      return mod.getTenantPortalUrl;
    }
  }
  throw new Error(
    "getTenantPortalUrl is not exported from apps/admin/lib/portal-url.ts or apps/admin/lib/api-client.ts",
  );
}

export function isLiveE2EMode(): boolean {
  return process.env.TEST_E2E_MODE === "live";
}

export function hasM2Artifacts(): boolean {
  return (
    repoFileExists(M2_ARTIFACT_PATHS.tenantDetailPage) &&
    repoFileExists(M2_ARTIFACT_PATHS.adminLoginPage) &&
    repoFileExists(M2_ARTIFACT_PATHS.adminMiddleware) &&
    repoFileExists(M2_ARTIFACT_PATHS.churchResetPasswordPage) &&
    !repoFileExists(M2_ARTIFACT_PATHS.removedDrawer)
  );
}

/**
 * Gates M2-only UI checks in mock mode so unbuilt M2 artifacts report as
 * honestly skipped rather than fake-passing, while live mode enforces them strictly.
 */
export function shouldSkipM2UiCheck(): boolean {
  return !hasM2Artifacts() && !isLiveE2EMode();
}

/**
 * Dynamic variable-path importer so TypeScript does not fail on unbuilt M2 files.
 */
export async function importRepoModule<T = Record<string, any>>(
  relativePath: string,
): Promise<T> {
  const fullPath = repoPath(relativePath);
  if (!existsSync(fullPath)) {
    throw new Error(`Expected module at ${relativePath} does not exist`);
  }
  return (await import(fullPath)) as T;
}

export async function renderRepoPageToHtml(
  relativePath: string,
  props?: Record<string, any>,
): Promise<string> {
  const reactPath = repoPath("apps/admin/node_modules/react/index.js");
  const rdsPath = repoPath("apps/admin/node_modules/react-dom/server.node.js");
  const reactMod = (await import(reactPath)) as {
    default?: { createElement: (...args: any[]) => any };
    createElement?: (...args: any[]) => any;
  };
  const rdsMod = (await import(rdsPath)) as {
    default?: { renderToString: (el: any) => string };
    renderToString?: (el: any) => string;
  };
  const createElement = reactMod.createElement || reactMod.default?.createElement;
  const renderToString = rdsMod.renderToString || rdsMod.default?.renderToString;
  if (!createElement || !renderToString) {
    throw new Error("Unable to load React / ReactDOMServer from apps/admin/node_modules");
  }
  const pageMod = await importRepoModule<{ default: any }>(relativePath);
  return renderToString(createElement(pageMod.default, props));
}

export async function withTempEnv<T>(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<T> | T,
): Promise<T> {
  const snapshot: Record<string, string | undefined> = {};
  for (const key of Object.keys(overrides)) {
    snapshot[key] = process.env[key];
    const nextVal = overrides[key];
    if (nextVal === undefined) {
      delete process.env[key];
    } else {
      (process.env as Record<string, string | undefined>)[key] = nextVal;
    }
  }
  try {
    return await fn();
  } finally {
    for (const key of Object.keys(snapshot)) {
      const prevVal = snapshot[key];
      if (prevVal === undefined) {
        delete process.env[key];
      } else {
        (process.env as Record<string, string | undefined>)[key] = prevVal;
      }
    }
  }
}

export async function withProductionFetch<T>(
  mockFetch: typeof fetch,
  fn: () => Promise<T>,
): Promise<T> {
  const originalFetch = globalThis.fetch;
  return withTempEnv(
    {
      NODE_ENV: "production",
      NEXT_PUBLIC_USE_MOCK: undefined,
    },
    async () => {
      globalThis.fetch = mockFetch;
      try {
        return await fn();
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );
}
