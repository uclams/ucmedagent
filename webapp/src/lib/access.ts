/** Request guards shared by middleware and route handlers (edge-safe). */
import { isAllowed } from "@/lib/allow";

/** Local development only: act as this allowlisted user without signing in. Never active in production builds. */
export function devBypassEmail(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  const email = process.env.DEV_USER_EMAIL?.trim().toLowerCase();
  return email && isAllowed(email) ? email : null;
}

/** Mutations must come from a page on this origin (browsers send Origin on every form POST). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Only same-site relative paths survive as redirect targets; anything else falls back to `fallback`. */
export function safeNext(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/^\/(login|auth|setup)(\/|\?|$)/.test(value)) return fallback;
  return value;
}
