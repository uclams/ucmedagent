import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/api";
import { paperFigures } from "@/lib/paper-figures";

const mediaTypes = { png: "image/png", svg: "image/svg+xml", csv: "text/csv; charset=utf-8" } as const;
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const identity = await guard();
  if (identity instanceof NextResponse) return identity;
  const { file } = await params;
  if (file === "paper-figures.zip") {
    const bytes = await readFile(path.join(process.cwd(), "paper-figures", file));
    return new Response(new Uint8Array(bytes), { headers: {
      "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="medagentbench-paper-figures.zip"',
      "Cache-Control": "private, no-store",
    } });
  }
  const match = /^([a-z0-9-]+)\.(png|svg|csv)$/.exec(file);
  if (!match || (match[1] !== "step3-full" && !paperFigures.some(figure => figure.id === match[1]))) {
    return NextResponse.json({ error: "Unknown figure" }, { status: 404 });
  }
  const format = match[2] as keyof typeof mediaTypes;
  const bytes = await readFile(path.join(process.cwd(), "paper-figures", file));
  const inline = format === "png" && req.nextUrl.searchParams.get("preview") === "1";
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": mediaTypes[format],
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="medagentbench-${file}"`,
    "Cache-Control": "private, no-store",
  } });
}
