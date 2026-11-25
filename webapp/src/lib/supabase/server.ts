import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTH_COOKIE, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseConfigured } from "./config";
import type { SessionClaims } from "./policy";

/** Supabase client bound to the request cookies (server components, route handlers, server actions). */
export async function supabaseServer(): Promise<SupabaseClient> {
  if (!supabaseConfigured()) throw new Error("Supabase Auth is not configured (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)");
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, { ...options, ...AUTH_COOKIE });
        } catch {
          // Server components cannot write cookies; middleware refreshes the session on the next request.
        }
      },
    },
  });
}

/** Verified claims of the current session (signature checked by Supabase), or null. */
export async function verifiedClaims(sb: SupabaseClient): Promise<SessionClaims | null> {
  const { data, error } = await sb.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return data.claims as unknown as SessionClaims;
}
