import "server-only";
import { NextResponse } from "next/server";

/**
 * Sign-in forms post here as plain HTML forms (303 redirects, works without JavaScript) or, when the page has
 * JavaScript, with `Accept: application/json` so errors show in place (the QR code stays on screen while a user retries
 * a code). Cookies written through next/headers ride along on either response.
 */
export function go(req: Request, path: string) {
  return NextResponse.redirect(new URL(path, req.url), 303);
}

const wantsJson = (req: Request) => (req.headers.get("accept") ?? "").includes("application/json");

/** Success, or a failure that must leave the page (e.g. session expired): navigate to `path`. */
export function done(req: Request, path: string) {
  return wantsJson(req) ? NextResponse.json({ redirect: path }, { headers: { "cache-control": "no-store" } }) : go(req, path);
}

/** Recoverable failure: show `code` in place, or reload `path` (which carries ?error=code) for plain form posts. */
export function retry(req: Request, code: string, path: string) {
  return wantsJson(req) ? NextResponse.json({ error: code }, { status: 400, headers: { "cache-control": "no-store" } }) : go(req, path);
}

export async function readForm(req: Request): Promise<FormData> {
  try {
    return await req.formData();
  } catch {
    return new FormData();
  }
}

export function field(f: FormData, key: string): string {
  const v = f.get(key);
  return typeof v === "string" ? v : "";
}

/** Builds `path?a=1&b=2`, skipping empty values. */
export function withQuery(path: string, params: Record<string, string | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${path}${path.includes("?") ? "&" : "?"}${s}` : path;
}

/** Keeps rejected attempts from answering faster than real ones. */
export const settle = (ms = 350) => new Promise((r) => setTimeout(r, ms));
