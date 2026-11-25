import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTH_COOKIE, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";
import { liveClaims } from "./verify";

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
  // Cookies of a revoked session are left alone: they grant nothing (the live check fails) and a transient Auth
  // outage should not sign everyone out.
  const claims = await liveClaims(supabase);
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
