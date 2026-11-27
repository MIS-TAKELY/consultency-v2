const HOSTNAME_RE = /^[a-z0-9][a-z0-9.-]*[a-z0-9]$/i;

export function getTenantPortalUrl(slug: string, customDomain?: string | null): string {
  const normalizedSlug = (slug || "").trim().toLowerCase();

  const rawDomain = (customDomain || "").trim();
  if (rawDomain) {
    let cleanDomain = rawDomain.replace(/^https?:\/\//i, "").trim();

    // Reject if there are embedded spaces
    if (/\s/.test(cleanDomain)) {
      // fall through
    } else {
      // Allow at most a single trailing slash
      const hadTrailingSlash = cleanDomain.endsWith("/");
      if (hadTrailingSlash) {
        cleanDomain = cleanDomain.replace(/\/+$/, "");
      }
      // If any slash remains, it's a path -> reject
      if (cleanDomain.includes("/")) {
        cleanDomain = "";
      }
      cleanDomain = cleanDomain.replace(/\/+$/, "").trim();

      if (
        cleanDomain &&
        HOSTNAME_RE.test(cleanDomain) &&
        cleanDomain.includes(".")
      ) {
        return `https://${cleanDomain}/login`;
      }
    }
    // malformed -> fall through to slug-based URL
  }

  const rootDomain =
    (typeof process !== "undefined" && process.env.NEXT_PUBLIC_ROOT_DOMAIN) || "";

  if (rootDomain && rootDomain.trim()) {
    const cleanRoot = rootDomain.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "").trim();
    if (cleanRoot.includes("localhost")) {
      return `http://${normalizedSlug}.${cleanRoot}/login`;
    }
    return `https://${normalizedSlug}.${cleanRoot}/login`;
  }

  return `http://${normalizedSlug}.localhost:3002/login`;
}
