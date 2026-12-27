import type { NextRequest } from "next/server";

export function isAllowedRequestOrigin(
  request: NextRequest,
  origin: string | null,
  configuredUrl?: string,
): boolean {
  if (!origin) return false;

  const allowedOrigins = new Set([request.nextUrl.origin]);
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    .trim();
  const forwardedProtocol = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim();

  if (forwardedHost && forwardedProtocol) {
    try {
      allowedOrigins.add(
        new URL(`${forwardedProtocol}://${forwardedHost}`).origin,
      );
    } catch {
      // Ignore malformed proxy headers; the request URL remains available.
    }
  }

  if (configuredUrl) {
    try {
      const configuredOrigin = new URL(configuredUrl).origin;
      const isLocalhost = /^(localhost|127\.0\.0\.1)$/.test(
        new URL(configuredOrigin).hostname,
      );
      if (process.env.NODE_ENV !== "production" || !isLocalhost) {
        allowedOrigins.add(configuredOrigin);
      }
    } catch {
      // Ignore malformed optional configuration.
    }
  }

  try {
    return allowedOrigins.has(new URL(origin).origin);
  } catch {
    return false;
  }
}
