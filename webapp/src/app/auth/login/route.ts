import { isAllowed } from "@/lib/allow";
import { safeNext, sameOrigin } from "@/lib/access";
import { supabaseConfigured } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";
import { done, field, readForm, retry, settle, withQuery } from "../_lib";

/** Step 1 of sign-in: email and password. Success leads to the authenticator step. */
export async function POST(req: Request) {
  const f = await readForm(req);
  const next = safeNext(field(f, "next"));
  const keep = next === "/" ? undefined : next;
  const fail = (code: string) => retry(req, code, withQuery("/login", { error: code, next: keep }));
  if (!sameOrigin(req)) return fail("origin");
  if (!supabaseConfigured()) return fail("config");

  const email = field(f, "email").trim().toLowerCase();
  const password = field(f, "password");
  // Same answer for unknown, non-allowlisted and wrong-password accounts.
  if (!email || !password || !isAllowed(email)) {
    await settle();
    return fail("invalid");
  }

  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return fail(error.status === 429 ? "rate" : "invalid");
  return done(req, withQuery("/login/verify", { next: keep }));
}
