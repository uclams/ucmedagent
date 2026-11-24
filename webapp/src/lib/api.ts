import "server-only";
import { NextResponse } from "next/server";
import { apiUser } from "@/lib/session";

export async function guard(): Promise<string | NextResponse> {
  const u = await apiUser();
  return u ?? NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

export function download(body: string, filename: string, type: string) {
  return new NextResponse(body, {
    headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" },
  });
}
