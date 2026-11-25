/** Request guards shared by middleware and route handlers (edge-safe). */
import { isAllowed } from "@/lib/allow";

/** Local development only: act as this allowlisted user without signing in. Never active in production builds. */
export function devBypassEmail(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  const email = process.env.DEV_USER_EMAIL?.trim().toLowerCase();
  return email && isAllowed(email) ? email : null;
}

/**
 * Mutations must come from a page on this origin.
 * The app sends `Referrer-Policy: no-referrer`, so browsers submit plain form posts with `Origin: null`; a real Origin
 * is compared with the host, otherwise the browser's `Sec-Fetch-Site` must say `same-origin`. A bare `null` origin
 * (also what a hostile page can produce) is never enough on its own.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && origin !== "null") {
    if (!host) return false;
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return req.headers.get("sec-fetch-site") === "same-origin";
}

/** Only same-site relative paths survive as redirect targets; anything else falls back to `fallback`. */
export function safeNext(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/^\/(login|auth|setup)(\/|\?|$)/.test(value)) return fallback;
  return value;
}
