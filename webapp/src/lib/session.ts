import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { devBypassEmail } from "@/lib/access";
import { isAllowed } from "@/lib/allow";
import { supabaseConfigured } from "@/lib/supabase/config";
import { evaluate, type AuthState, type SessionClaims } from "@/lib/supabase/policy";
import { supabaseServer, verifiedClaims } from "@/lib/supabase/server";

/**
 * Identity for pages, route handlers and server actions. It is derived from the verified Supabase session on every
 * request (never from a request header), so it holds even if middleware were bypassed. Cached per request.
 */
export const authState = cache(async (): Promise<{ state: AuthState; claims: SessionClaims | null }> => {
  const dev = devBypassEmail();
  if (dev) return { state: { kind: "ok", email: dev, userId: "dev" }, claims: null };
  if (!supabaseConfigured()) return { state: { kind: "anon" }, claims: null };
  const claims = await verifiedClaims(await supabaseServer());
  return { state: evaluate(claims, isAllowed), claims };
});

export async function currentUser(): Promise<string | null> {
  const { state } = await authState();
  return state.kind === "ok" ? state.email : null;
}

export async function requireUser(): Promise<string> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

export const apiUser = currentUser;
