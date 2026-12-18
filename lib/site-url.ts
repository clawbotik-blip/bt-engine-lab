export const DEFAULT_SITE_URL = "https://www.btenginelab.com";

/**
 * The site's public address from `NEXT_PUBLIC_SITE_URL`. A missing, blank or
 * malformed value gives the default instead of breaking every page.
 */
export function resolveSiteUrl(raw: string | undefined): string {
  const value = raw?.trim().replace(/\/+$/, "");
  if (!value) return DEFAULT_SITE_URL;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : DEFAULT_SITE_URL;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/**
 * The address to build links back to the site from while answering a request:
 * the configured one, else wherever the request itself arrived (local
 * development and preview deployments have no configured address).
 */
export function requestSiteUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  return configured || new URL(request.url).origin;
}

export const SITE_URL =resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
