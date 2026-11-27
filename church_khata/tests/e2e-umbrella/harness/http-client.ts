/**
 * Opaque-Box Fluent HTTP Client for E2E Umbrella Tests
 * Exclusively uses standard HTTP requests (fetch) over the network.
 */

export interface RequestOptions {
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
}

export interface ApiResponse<T = any> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
  rawText: string;
}

export class E2EHttpClient {
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(baseUrl: string, defaultHeaders: Record<string, string> = {}) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...defaultHeaders,
    };
  }

  withTenant(tenantIdOrSlug: string): E2EHttpClient {
    return new E2EHttpClient(this.baseUrl, {
      ...this.defaultHeaders,
      "x-tenant-id": tenantIdOrSlug,
      "x-tenant-slug": tenantIdOrSlug,
    });
  }

  withBranch(branchId: string): E2EHttpClient {
    return new E2EHttpClient(this.baseUrl, {
      ...this.defaultHeaders,
      "x-branch-id": branchId,
    });
  }

  withMember(memberId: string): E2EHttpClient {
    return new E2EHttpClient(this.baseUrl, {
      ...this.defaultHeaders,
      "x-member-id": memberId,
    });
  }

  withHeaders(headers: Record<string, string>): E2EHttpClient {
    return new E2EHttpClient(this.baseUrl, {
      ...this.defaultHeaders,
      ...headers,
    });
  }

  withoutHeaders(headerKeys: string[]): E2EHttpClient {
    const updated = { ...this.defaultHeaders };
    for (const key of headerKeys) {
      delete updated[key];
      delete updated[key.toLowerCase()];
    }
    return new E2EHttpClient(this.baseUrl, updated);
  }

  async get<T = any>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("GET", path, undefined, options);
  }

  async post<T = any>(path: string, body?: any, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("POST", path, body, options);
  }

  async put<T = any>(path: string, body?: any, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", path, body, options);
  }

  async delete<T = any>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", path, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body?: any,
    options?: RequestOptions,
  ): Promise<ApiResponse<T>> {
    let url = `${this.baseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
    if (options?.query) {
      const q = new URLSearchParams();
      for (const [k, v] of Object.entries(options.query)) {
        if (v !== undefined) {
          q.append(k, String(v));
        }
      }
      const qs = q.toString();
      if (qs) {
        url += `${url.includes("?") ? "&" : "?"}${qs}`;
      }
    }

    const headers: Record<string, string> = {
      ...this.defaultHeaders,
      ...(options?.headers || {}),
    };

    // Remove undefined headers if any
    for (const [k, v] of Object.entries(headers)) {
      if (v === undefined) {
        delete headers[k];
      }
    }

    const reqInit: RequestInit = {
      method,
      headers,
      body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
    };

    let res: Response;
    try {
      res = await fetch(url, reqInit);
    } catch (err: any) {
      // If client-side HTTP protocol rejects invalid header values (e.g. whitespace or control chars),
      // synthesize a 400 Bad Request response as per HTTP RFC specs.
      if (err instanceof TypeError && err.message.includes("Header")) {
        return {
          status: 400,
          ok: false,
          headers: new Headers(),
          data: { error: err.message },
          rawText: err.message,
        };
      }
      throw err;
    }
    const rawText = await res.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = rawText;
    }

    return {
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      data,
      rawText,
    };
  }
}

export function createTestClient(baseUrl: string): E2EHttpClient {
  return new E2EHttpClient(baseUrl);
}
