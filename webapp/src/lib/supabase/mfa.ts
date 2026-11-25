import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type TotpFactor = { id: string; name: string | null; createdAt: string; updatedAt: string };
export type Enrollment = { factorId: string; qr: string; secret: string; uri: string };

const ISSUER = "MedAgentBench UCLA";

export async function verifiedTotpFactors(sb: SupabaseClient): Promise<TotpFactor[]> {
  const { data, error } = await sb.auth.mfa.listFactors();
  if (error || !data) return [];
  return data.all
    .filter((f) => f.factor_type === "totp" && f.status === "verified")
    .map((f) => ({ id: f.id, name: f.friendly_name ?? null, createdAt: f.created_at, updatedAt: f.updated_at }));
}

/**
 * Starts a new authenticator enrollment. Unverified factors left over from abandoned attempts are removed first,
 * so a user never accumulates half-finished factors. Verified factors are kept (they are replaced only after the
 * new one is confirmed).
 */
export async function startEnrollment(sb: SupabaseClient): Promise<Enrollment | null> {
  const { data: listed } = await sb.auth.mfa.listFactors();
  for (const f of listed?.all ?? []) {
    if (f.factor_type === "totp" && f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
  }
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `Authenticator app (${stamp} UTC)`, issuer: ISSUER });
  if (error || !data || data.type !== "totp") return null;
  const raw = data.totp.qr_code;
  const qr = raw.startsWith("data:") ? raw : `data:image/svg+xml;utf-8,${encodeURIComponent(raw)}`;
  return { factorId: data.id, qr, secret: data.totp.secret, uri: data.totp.uri };
}
