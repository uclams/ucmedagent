import { createRemoteJWKSet } from "jose/jwks/remote";
import { jwtVerify } from "jose/jwt/verify";
import { isAllowed } from "@/lib/allow";

/**
 * Cloudflare Access sits in front of the whole app (one-time email PIN). Access forwards a signed JWT in the
 * `Cf-Access-Jwt-Assertion` header (and the CF_Authorization cookie). We verify it here as defence in depth:
 * signature (team JWKS), issuer, audience (the Access application's AUD tag), then the email allowlist.
 */
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let jwksTeam = "";

export type AccessResult = { ok: true; email: string } | { ok: false; reason: string };

export async function verifyAccess(headers: Headers, cookie: string | undefined): Promise<AccessResult> {
  if (process.env.NODE_ENV !== "production" && process.env.DEV_USER_EMAIL) {
    const email = process.env.DEV_USER_EMAIL.toLowerCase();
    return isAllowed(email) ? { ok: true, email } : { ok: false, reason: "DEV_USER_EMAIL not in ALLOWED_EMAILS" };
  }
  const team = process.env.CF_ACCESS_TEAM; // e.g. "uclamed" for uclamed.cloudflareaccess.com
  const aud = process.env.CF_ACCESS_AUD;
  if (!team || !aud) return { ok: false, reason: "server missing CF_ACCESS_TEAM / CF_ACCESS_AUD" };
  const token = headers.get("cf-access-jwt-assertion") ?? cookie;
  if (!token) return { ok: false, reason: "no Cloudflare Access token" };
  const issuer = `https://${team}.cloudflareaccess.com`;
  if (!jwks || jwksTeam !== team) {
    jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    jwksTeam = team;
  }
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: aud });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    if (!isAllowed(email)) return { ok: false, reason: `email not allowed: ${email || "(none)"}` };
    return { ok: true, email };
  } catch (e) {
    return { ok: false, reason: `invalid Access token: ${(e as Error).message}` };
  }
}
