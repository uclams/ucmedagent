import { isAllowed } from "@/lib/allow";
import { sameOrigin } from "@/lib/access";
import { canSetPassword, passwordProblem } from "@/lib/supabase/policy";
import { supabaseServer, verifiedClaims } from "@/lib/supabase/server";
import { done, field, readForm, retry } from "../_lib";

/**
 * Sets or changes the password. Allowed with a fresh authenticator code, or within an hour of opening a setup link
 * (invited and reset users have no second factor yet).
 */
export async function POST(req: Request) {
  const f = await readForm(req);
  const fromAccount = field(f, "return_to") === "account";
  const fail = (code: string) => retry(req, code, fromAccount ? `/account?error=${code}#password` : `/setup?step=password&error=${code}`);
  if (!sameOrigin(req)) return fail("origin");

  const sb = await supabaseServer();
  const claims = await verifiedClaims(sb);
  if (!claims) return done(req, "/login?error=session");
  if (!isAllowed(claims.email)) {
    await sb.auth.signOut({ scope: "local" });
    return done(req, "/login?error=denied");
  }
  if (!canSetPassword(claims)) return done(req, fromAccount ? "/login/verify?next=%2Faccount&reason=stale" : "/login?error=session");

  const password = field(f, "password");
  const problem = passwordProblem(password);
  if (problem) return fail(problem);
  if (password !== field(f, "confirm")) return fail("mismatch");

  const { error } = await sb.auth.updateUser({ password, data: { password_set_at: new Date().toISOString() } });
  if (error) return fail(error.code === "same_password" ? "same" : error.code === "weak_password" ? "weak" : error.status === 429 ? "rate" : "failed");
  // Re-issue the access token so its user_metadata carries password_set_at (middleware reads it from the token).
  await sb.auth.refreshSession();
  return done(req, fromAccount ? "/account?saved=password" : "/setup?step=mfa");
}
