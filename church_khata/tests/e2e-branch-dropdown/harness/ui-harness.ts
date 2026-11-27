import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

export const REPO_ROOT = resolve(import.meta.dir, "../../..");

export const BRANCH_UI_PATHS = {
  churchApiClient: "apps/church/lib/api-client.ts",
  churchBranchContext: "apps/church/lib/branch-context.tsx",
  churchTenantContext: "apps/church/lib/tenant-context.ts",
  branchSwitcher: "apps/church/components/branch-switcher.tsx",
  addBranchModal: "apps/church/components/add-branch-modal.tsx",
  churchDashboardShell: "apps/church/components/church-dashboard-shell.tsx",
  churchSidebar: "apps/church/components/church-sidebar.tsx",
  addMemberDialog: "apps/church/components/members/add-member-dialog.tsx",
  churchSettingsPage: "apps/church/app/settings/page.tsx",
  churchMembersPage: "apps/church/app/members/page.tsx",
  churchAttendancePage: "apps/church/app/attendance/page.tsx",
  churchPastoralCarePage: "apps/church/app/pastoral-care/page.tsx",
  churchFinanceRouteGuard: "apps/church/components/finance-route-guard.tsx",
  adminApiClient: "apps/admin/lib/api-client.ts",
  adminTenantDetailPage: "apps/admin/app/tenants/[id]/page.tsx",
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

/**
 * Dynamic variable-path importer so TypeScript does not fail on uncreated M2/M3 files
 * and `bun test` discovers all test suites cleanly before M2/M3 land.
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

async function loadReactAndServer(appName: "church" | "admin"): Promise<{
  createElement: (...args: any[]) => any;
  renderToString: (el: any) => string;
}> {
  const reactPath = repoPath(`apps/${appName}/node_modules/react/index.js`);
  const rdsPath = repoPath(`apps/${appName}/node_modules/react-dom/server.node.js`);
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
    throw new Error(`Unable to load React / ReactDOMServer from apps/${appName}/node_modules`);
  }
  return { createElement, renderToString };
}

export async function renderChurchComponentToHtml(
  relativePath: string,
  exportName: string,
  props?: Record<string, any>,
  wrapper?: {
    relativePath: string;
    exportName: string;
    props?: Record<string, any>;
  },
): Promise<string> {
  const { createElement, renderToString } = await loadReactAndServer("church");
  const mod = await importRepoModule<Record<string, any>>(relativePath);
  const Component = exportName === "default" ? mod.default : mod[exportName];
  if (typeof Component !== "function") {
    throw new Error(`Component "${exportName}" not exported from ${relativePath}`);
  }
  let el = createElement(Component, props);
  if (wrapper) {
    const wrapMod = await importRepoModule<Record<string, any>>(wrapper.relativePath);
    const WrapperComp =
      wrapper.exportName === "default" ? wrapMod.default : wrapMod[wrapper.exportName];
    if (typeof WrapperComp !== "function") {
      throw new Error(`Wrapper "${wrapper.exportName}" not exported from ${wrapper.relativePath}`);
    }
    el = createElement(WrapperComp, wrapper.props, el);
  }
  return renderToString(el);
}

export async function renderAdminComponentToHtml(
  relativePath: string,
  exportName: string,
  props?: Record<string, any>,
): Promise<string> {
  const { createElement, renderToString } = await loadReactAndServer("admin");
  const mod = await importRepoModule<Record<string, any>>(relativePath);
  const Component = exportName === "default" ? mod.default : mod[exportName];
  if (typeof Component !== "function") {
    throw new Error(`Component "${exportName}" not exported from ${relativePath}`);
  }
  return renderToString(createElement(Component, props));
}

export async function getChurchReactCreateElement(): Promise<(...args: any[]) => any> {
  const { createElement } = await loadReactAndServer("church");
  return createElement;
}

export async function getChurchRenderToString(): Promise<(el: any) => string> {
  const { renderToString } = await loadReactAndServer("church");
  return renderToString;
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

export interface ProductionFetchOptions {
  baseUrl: string;
  cookie?: string;
  tenantId?: string;
  tenantSlug?: string;
  branchId?: string;
}

/**
 * Forces NODE_ENV="production", clears NEXT_PUBLIC_USE_MOCK, sets NEXT_PUBLIC_API_URL,
 * and injects session cookies into globalThis.fetch so apps/church and apps/admin
 * apiClient instances NEVER fall back to mock/fallbackData on API errors.
 */
export async function withProductionFetch<T>(
  opts: ProductionFetchOptions,
  fn: (capturedRequests: Array<{ url: string; method: string; headers: Headers }>) => Promise<T>,
): Promise<T> {
  const originalFetch = globalThis.fetch;
  const captured: Array<{ url: string; method: string; headers: Headers }> = [];

  const wrappedFetch: typeof fetch = (async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    const reqUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    if (opts.cookie && !headers.has("cookie")) {
      headers.set("cookie", opts.cookie);
    }
    captured.push({
      url: reqUrl,
      method: (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase(),
      headers,
    });
    return originalFetch(input, { ...init, headers });
  }) as typeof fetch;

  return withTempEnv(
    {
      NODE_ENV: "production",
      NEXT_PUBLIC_USE_MOCK: undefined,
      NEXT_PUBLIC_API_URL: opts.baseUrl,
      NEXT_PUBLIC_TENANT_ID: opts.tenantId,
      NEXT_PUBLIC_BRANCH_ID: opts.branchId,
    },
    async () => {
      globalThis.fetch = wrappedFetch;
      try {
        return await fn(captured);
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );
}
