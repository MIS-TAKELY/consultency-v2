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

export class AdminE2EHttpClient {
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

  withCookie(cookie: string): AdminE2EHttpClient {
    return new AdminE2EHttpClient(this.baseUrl, {
      ...this.defaultHeaders,
      cookie,
    });
  }

  withTenant(tenantIdOrSlug: string): AdminE2EHttpClient {
    return new AdminE2EHttpClient(this.baseUrl, {
      ...this.defaultHeaders,
      "x-tenant-id": tenantIdOrSlug,
      "x-tenant-slug": tenantIdOrSlug,
    });
  }

  withHeaders(headers: Record<string, string>): AdminE2EHttpClient {
    return new AdminE2EHttpClient(this.baseUrl, {
      ...this.defaultHeaders,
      ...headers,
    });
  }

  withoutHeaders(headerKeys: string[]): AdminE2EHttpClient {
    const updated = { ...this.defaultHeaders };
    for (const key of headerKeys) {
      delete updated[key];
      delete updated[key.toLowerCase()];
    }
    return new AdminE2EHttpClient(this.baseUrl, updated);
  }

  async get<T = any>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("GET", path, undefined, options);
  }

  async post<T = any>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("POST", path, body, options);
  }

  async put<T = any>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", path, body, options);
  }

  async patch<T = any>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("PATCH", path, body, options);
  }

  async delete<T = any>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", path, undefined, options);
  }

  async signIn(
    email: string,
    password: string,
    extraHeaders?: Record<string, string>,
  ): Promise<{ response: ApiResponse<any>; cookie: string | null }> {
    const response = await this.post(
      "/api/auth/sign-in/email",
      { email, password },
      extraHeaders ? { headers: extraHeaders } : undefined,
    );
    const cookie = extractSessionCookie(response.headers);
    return { response, cookie };
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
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

    for (const [k, v] of Object.entries(headers)) {
      if (v === undefined) {
        delete headers[k];
      }
    }

    const reqInit: RequestInit = {
      method,
      headers,
      body:
        body !== undefined
          ? typeof body === "string"
            ? body
            : JSON.stringify(body)
          : undefined,
    };

    let res: Response;
    try {
      res = await fetch(url, reqInit);
    } catch (err: unknown) {
      if (err instanceof TypeError && err.message.includes("Header")) {
        return {
          status: 400,
          ok: false,
          headers: new Headers(),
          data: { error: err.message } as unknown as T,
          rawText: err.message,
        };
      }
      throw err;
    }

    const rawText = await res.text();
    let data: T;
    try {
      data = (rawText ? JSON.parse(rawText) : null) as T;
    } catch {
      data = rawText as unknown as T;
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

export function extractSessionCookie(headers: Headers): string | null {
  const setCookie = headers.get("set-cookie");
  if (!setCookie) return null;
  const parts = setCookie
    .split(/,(?=[^;]+=[^;]+)/)
    .map((c) => c.trim().split(";")[0])
    .filter((kv): kv is string => Boolean(kv));
  const found = parts.find((kv) => kv.startsWith("better-auth.session_token="));
  return found || null;
}

export function createAdminHttpClient(baseUrl: string): AdminE2EHttpClient {
  return new AdminE2EHttpClient(baseUrl);
}
