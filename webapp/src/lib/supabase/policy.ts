/**
 * Pure access policy, shared by middleware and server code (edge-safe, no I/O).
 *
 * A request is allowed only when the verified session belongs to an allowlisted email, was upgraded to AAL2 with an
 * authenticator code, and that code was entered in the last 12 hours.
 */
export const MFA_MAX_AGE_S = 12 * 60 * 60;
/** How long a session opened from a setup link may set a password without a second factor. */
export const LINK_AUTH_WINDOW_S = 60 * 60;

const TOTP_METHODS = new Set(["totp", "mfa/totp"]);
const LINK_METHODS = new Set(["otp", "magiclink", "recovery", "invite", "email/signup", "email_change"]);
const PASSWORD_METHODS = new Set(["password"]);

export type AmrEntry = { method: string; timestamp: number };
export type SessionClaims = {
  sub: string;
  email?: string;
  aal?: string;
  amr?: AmrEntry[];
  user_metadata?: Record<string, unknown>;
};

export type AuthState =
  | { kind: "anon" }
  | { kind: "denied"; email: string }
  | { kind: "needs_password"; email: string }
  | { kind: "needs_mfa"; email: string; reason: "aal1" | "stale" }
  | { kind: "ok"; email: string; userId: string };

function latest(claims: SessionClaims, methods: Set<string>): number | null {
  const ts = (claims.amr ?? []).filter((a) => methods.has(a.method)).map((a) => Number(a.timestamp) || 0);
  return ts.length ? Math.max(...ts) : null;
}

export const totpVerifiedAt = (c: SessionClaims) => latest(c, TOTP_METHODS);
export const linkAuthAt = (c: SessionClaims) => latest(c, LINK_METHODS);

export function hasFreshMfa(c: SessionClaims, now = Math.floor(Date.now() / 1000)): boolean {
  const t = totpVerifiedAt(c);
  return c.aal === "aal2" && t !== null && now - t <= MFA_MAX_AGE_S;
}

/** Setting a password needs either a fresh second factor or a session opened from a setup link in the last hour. */
export function canSetPassword(c: SessionClaims, now = Math.floor(Date.now() / 1000)): boolean {
  if (hasFreshMfa(c, now)) return true;
  const l = linkAuthAt(c);
  return l !== null && now - l <= LINK_AUTH_WINDOW_S;
}

function passwordSetAt(c: SessionClaims): number | null {
  const ms = Date.parse(String(c.user_metadata?.password_set_at ?? ""));
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

/**
 * Signed in from a setup link (invite or reset) and has not chosen a password since opening it. Admin resets
 * scramble the old password, so a reset link always leads through the password step.
 */
export function needsPassword(c: SessionClaims): boolean {
  const link = linkAuthAt(c);
  if (link === null) return false;
  const setAt = passwordSetAt(c);
  const signedInWithPassword = latest(c, PASSWORD_METHODS);
  return (setAt === null || setAt < link) && (signedInWithPassword === null || signedInWithPassword < link);
}

export function evaluate(
  claims: SessionClaims | null,
  isAllowed: (email: string) => boolean,
  now = Math.floor(Date.now() / 1000),
): AuthState {
  if (!claims?.sub) return { kind: "anon" };
  const email = (claims.email ?? "").toLowerCase();
  if (!email || !isAllowed(email)) return { kind: "denied", email };
  if (needsPassword(claims)) return { kind: "needs_password", email };
  if (claims.aal !== "aal2") return { kind: "needs_mfa", email, reason: "aal1" };
  if (!hasFreshMfa(claims, now)) return { kind: "needs_mfa", email, reason: "stale" };
  return { kind: "ok", email, userId: claims.sub };
}

/** Password rule enforced by the app (Supabase enforces its own minimum as well). */
export function passwordProblem(pw: string): "short" | "weak" | "long" | null {
  if (pw.length < 12) return "short";
  if (pw.length > 128) return "long";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "weak";
  return null;
}
