import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionClaims } from "./policy";

/**
 * Session check used by middleware and server code (edge-safe).
 * getClaims verifies the token signature (and refreshes an expired token); getUser asks Supabase Auth whether the
 * session still exists, so "sign out everywhere" and admin resets take effect immediately instead of when the
 * access token expires. Email and user_metadata come from the live user record, not the possibly older token.
 */
export async function liveClaims(sb: SupabaseClient): Promise<SessionClaims | null> {
  const { data, error } = await sb.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const { data: live, error: liveError } = await sb.auth.getUser();
  if (liveError || !live?.user || live.user.id !== data.claims.sub) return null;
  const claims = data.claims as unknown as SessionClaims;
  return { ...claims, email: live.user.email ?? claims.email, user_metadata: live.user.user_metadata ?? claims.user_metadata };
}
