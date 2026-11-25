import type { EmailOtpType } from "@supabase/supabase-js";
import { isAllowed } from "@/lib/allow";
import { sameOrigin } from "@/lib/access";
import { supabaseConfigured } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";
import { field, go, readForm } from "../_lib";

const TYPES = new Set<EmailOtpType>(["invite", "recovery", "magiclink", "email"]);

/**
 * Redeems a setup link (invite or reset). The link itself opens /auth/confirm, which only shows a Continue button,
 * so chat or email link previews cannot use up the one-time token; the token is spent here, on POST.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return go(req, "/login?error=origin");
  if (!supabaseConfigured()) return go(req, "/login?error=config");
  const f = await readForm(req);
  const tokenHash = field(f, "token_hash");
  const type = field(f, "type") as EmailOtpType;
  if (!tokenHash || !TYPES.has(type)) return go(req, "/login?error=link");

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error || !data.user) return go(req, "/login?error=link");
  if (!isAllowed(data.user.email)) {
    await sb.auth.signOut({ scope: "local" });
    return go(req, "/login?error=denied");
  }
  return go(req, "/setup");
}
