import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isAllowed } from "@/lib/allow";

const USER_HEADER = "x-mab-user";

/** Identity set by middleware after verifying the Cloudflare Access JWT; re-checked here (defence in depth). */
export async function currentUser(): Promise<string | null> {
  const email = (await headers()).get(USER_HEADER);
  return isAllowed(email) ? email!.toLowerCase() : null;
}

export async function requireUser(): Promise<string> {
  const u = await currentUser();
  if (!u) notFound();
  return u;
}

export const apiUser = currentUser;
