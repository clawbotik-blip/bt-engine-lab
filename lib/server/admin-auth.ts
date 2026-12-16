import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

export type AdminAuthResult = "ok" | "unauthorized" | "disabled";

/** Compares two strings without leaking, through timing, how much of them matched. */
function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/**
 * Checks an HTTP Basic `Authorization` header against the configured admin
 * login. "disabled" means no login is configured, in which case the admin
 * pages must not be reachable at all.
 */
export function checkBasicAuth(header: string | null, user?: string, password?: string): AdminAuthResult {
  if (!user?.trim() || !password?.trim()) return "disabled";
  if (!header) return "unauthorized";

  const match = /^Basic\s+(\S+)$/i.exec(header.trim());
  if (!match) return "unauthorized";

  const decoded = Buffer.from(match[1], "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator === -1) return "unauthorized";

  // Evaluate both comparisons so a wrong user costs the same as a wrong password.
  const userOk = safeEqual(decoded.slice(0, separator), user);
  const passwordOk = safeEqual(decoded.slice(separator + 1), password);
  return userOk && passwordOk ? "ok" : "unauthorized";
}

/** The admin login check for the current environment's ADMIN_USER / ADMIN_PASSWORD. */
export function checkAdminRequest(authorizationHeader: string | null): AdminAuthResult {
  return checkBasicAuth(authorizationHeader, process.env.ADMIN_USER, process.env.ADMIN_PASSWORD);
}
