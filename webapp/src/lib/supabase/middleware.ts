import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTH_COOKIE, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";
import type { SessionClaims } from "./policy";

/**
 * Refreshes the Supabase session for this request and verifies it. Any refreshed cookies land on `response()`;
 * use `carry()` to copy them onto a redirect so the browser keeps the new tokens.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase: SupabaseClient = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, { ...options, ...AUTH_COOKIE });
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const claims = (data?.claims?.sub ? data.claims : null) as unknown as SessionClaims | null;
  return {
    supabase,
    claims,
    response: () => response,
    carry: (target: NextResponse) => {
      for (const c of response.cookies.getAll()) target.cookies.set(c);
      return target;
    },
  };
}
