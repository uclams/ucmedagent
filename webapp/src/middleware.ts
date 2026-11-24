import { NextResponse, type NextRequest } from "next/server";
import { verifyAccess } from "@/lib/access";

export const USER_HEADER = "x-mab-user";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/unauthorized") return NextResponse.next();
  const r = await verifyAccess(req.headers, req.cookies.get("CF_Authorization")?.value);
  if (!r.ok) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    return new NextResponse(
      `<!doctype html><meta charset="utf-8"><title>Unauthorized</title><body style="font:14px system-ui;padding:40px;max-width:560px">
       <h1 style="font-size:18px">Access restricted</h1><p>This research prototype is limited to approved MedAgentBench study members.
       Sign in through the study's Cloudflare Access login, or ask the team lead to add your email.</p></body>`,
      { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
    );
  }
  // Never trust an incoming copy of the identity header: always overwrite it.
  const headers = new Headers(req.headers);
  headers.set(USER_HEADER, r.email);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
