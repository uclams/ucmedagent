import { NextResponse, type NextRequest } from "next/server";
import { q, withClient } from "@/lib/db";
import { guard } from "@/lib/api";
import { parseTaskUpload, validateTasks } from "@/lib/taskio";

export const dynamic = "force-dynamic";
const MAX = 2 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g instanceof NextResponse) return g;
  const form = await req.formData();
  const file = form.get("file");
  const mode = String(form.get("mode") ?? "preview");
  if (!(file instanceof File)) return NextResponse.json({ error: "no file" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "file too large (2 MB max)" }, { status: 413 });
  const { raw, parseError } = parseTaskUpload(await file.text(), file.name);
  if (parseError) return NextResponse.json({ error: parseError }, { status: 400 });
  const results = await validateTasks(raw);
  const nErr = results.filter((r) => r.errors.length).length;
  if (mode !== "commit") return NextResponse.json({ mode: "preview", n: results.length, n_errors: nErr, results });
  if (nErr) return NextResponse.json({ error: `fix ${nErr} row(s) with errors before committing`, results }, { status: 422 });
  try {
    const uploadId = await withClient(async (client) => {
      await client.query("BEGIN");
      try {
        const { rows: [up] } = await client.query(
          `INSERT INTO task_uploads (kind, filename, format, uploaded_by, n_rows, n_errors, committed) VALUES ('tasks',$1,$2,$3,$4,0,true) RETURNING id`,
          [file.name, file.name.toLowerCase().endsWith(".json") ? "json" : "csv", g, results.length]);
        for (const r of results) {
          await client.query(`INSERT INTO task_drafts (upload_id, task_id, task, warnings, created_by) VALUES ($1,$2,$3,$4,$5)`,
            [up.id, r.id, JSON.stringify(r.task), JSON.stringify(r.warnings), g]);
        }
        await client.query("COMMIT");
        return up.id as number;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      }
    });
    return NextResponse.json({ mode: "commit", upload_id: uploadId, n: results.length });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function GET() {
  const g = await guard();
  if (g instanceof NextResponse) return g;
  return NextResponse.json(await q(`SELECT id, filename, format, uploaded_by, n_rows, created_at FROM task_uploads ORDER BY id DESC LIMIT 20`));
}
