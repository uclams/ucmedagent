import { NextResponse, type NextRequest } from "next/server";
import { devBypassEmail, safeNext } from "@/lib/access";
import { isAllowed } from "@/lib/allow";
import { supabaseConfigured } from "@/lib/supabase/config";
import { updateSession } from "@/lib/supabase/middleware";
import { evaluate } from "@/lib/supabase/policy";

/**
 * Every request outside the sign-in pages needs a verified Supabase session for an allowlisted email with a fresh
 * authenticator code (see lib/supabase/policy.ts). Middleware only routes people to the right sign-in step; pages,
 * route handlers and server actions verify the session again themselves (lib/session.ts).
 */
const AUTH_PAGES = /^\/(login|setup)(\/|$)/;
const AUTH_ROUTES = /^\/auth(\/|$)/;

function unauthorized(status = 401) {
  return NextResponse.json({ error: status === 503 ? "sign-in is not configured" : "unauthorized" }, { status, headers: { "cache-control": "no-store" } });
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const isAuthPage = AUTH_PAGES.test(pathname) || AUTH_ROUTES.test(pathname);

  if (devBypassEmail()) return NextResponse.next();
  if (!supabaseConfigured()) {
    if (isAuthPage) return NextResponse.next();
    return isApi ? unauthorized(503) : new NextResponse("Sign-in is not configured for this deployment.", { status: 503 });
  }

  const s = await updateSession(req);
  const state = evaluate(s.claims, isAllowed);
  const to = (path: string) => s.carry(NextResponse.redirect(new URL(path, req.url)));
  const here = encodeURIComponent(pathname + search);

  if (state.kind === "denied") {
    await s.supabase.auth.signOut({ scope: "local" });
    if (isApi) return s.carry(unauthorized());
    return pathname === "/login" ? s.response() : to("/login?error=denied");
  }

  if (isAuthPage) {
    if (state.kind === "ok" && AUTH_PAGES.test(pathname)) return to(safeNext(req.nextUrl.searchParams.get("next")));
    return s.response();
  }

  switch (state.kind) {
    case "ok":
      return s.response();
    case "anon":
      return isApi ? s.carry(unauthorized()) : to(`/login?next=${here}`);
    case "needs_password":
      return isApi ? s.carry(unauthorized()) : to("/setup");
    case "needs_mfa":
      return isApi ? s.carry(unauthorized()) : to(`/login/verify?next=${here}${state.reason === "stale" ? "&reason=stale" : ""}`);
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
