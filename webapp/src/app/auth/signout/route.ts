import { devBypassEmail, sameOrigin } from "@/lib/access";
import { supabaseConfigured } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";
import { field, go, readForm } from "../_lib";

/** Signs out this browser, or every device with scope=global (Account page). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return go(req, "/");
  if (devBypassEmail() || !supabaseConfigured()) return go(req, "/login?notice=signed_out");
  const f = await readForm(req);
  const scope = field(f, "scope") === "global" ? "global" : "local";
  const sb = await supabaseServer();
  await sb.auth.signOut({ scope });
  return go(req, `/login?notice=${scope === "global" ? "signed_out_all" : "signed_out"}`);
}
