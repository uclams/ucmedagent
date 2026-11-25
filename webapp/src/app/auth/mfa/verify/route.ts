import { isAllowed } from "@/lib/allow";
import { safeNext, sameOrigin } from "@/lib/access";
import { verifiedTotpFactors } from "@/lib/supabase/mfa";
import { supabaseServer, verifiedClaims } from "@/lib/supabase/server";
import { done, field, readForm, retry, withQuery } from "../../_lib";

/**
 * Checks a 6-digit authenticator code. Used for sign-in, for confirming a new authenticator during setup, and for
 * replacing an authenticator from the account page (the old one is removed only after the new one works).
 */
export async function POST(req: Request) {
  const f = await readForm(req);
  const mode = field(f, "mode");
  const next = safeNext(field(f, "next"));
  const keep = next === "/" ? undefined : next;
  const fail = (code: string) =>
    retry(
      req,
      code,
      mode === "replace"
        ? withQuery("/account/authenticator", { error: code })
        : mode === "setup"
          ? withQuery("/setup", { step: "mfa", error: code })
          : withQuery("/login/verify", { error: code, next: keep }),
    );
  if (!sameOrigin(req)) return fail("origin");

  const sb = await supabaseServer();
  const claims = await verifiedClaims(sb);
  if (!claims) return done(req, "/login?error=session");
  if (!isAllowed(claims.email)) {
    await sb.auth.signOut({ scope: "local" });
    return done(req, "/login?error=denied");
  }

  const factorId = field(f, "factor_id");
  const code = field(f, "code").replace(/\s+/g, "");
  if (!factorId || !/^\d{6}$/.test(code)) return fail("code");

  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return fail(error.status === 429 ? "rate" : "code");

  if (mode === "replace") {
    for (const old of await verifiedTotpFactors(sb)) {
      if (old.id !== factorId) await sb.auth.mfa.unenroll({ factorId: old.id });
    }
    return done(req, "/account?saved=authenticator");
  }
  return done(req, mode === "setup" ? "/" : next);
}
