import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/api";
import { q } from "@/lib/db";
import { getRecord, isEditable, saveDbOnly, summarize, upsertCohort, validate } from "@/lib/synthetic";

export const dynamic = "force-dynamic";
const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

async function forbidden(mrn: string) {
  return NextResponse.json({ error: `${mrn} is not an editable synthetic patient. Real (Stanford) patients are read-only.` }, { status: 403 });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ mrn: string }> }) {
  const g = await guard();
  if (g instanceof NextResponse) return g;
  const { mrn } = await params;
  if (!(await isEditable(mrn))) return forbidden(mrn);
  const edits = await q(`SELECT id, editor, created_at, summary, applied FROM synthetic_edits WHERE mrn = $1 ORDER BY id DESC LIMIT 20`, [mrn]);
  return NextResponse.json({ record: await getRecord(mrn), edits, mode: localMode() ? "local" : "db-only" });
}

/** Local mode = running under Node (not Workers) with a FHIR server configured. */
function localMode(): boolean {
  return !onWorkers && !!process.env.FHIR_API_BASE;
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ mrn: string }> }) {
  const g = await guard();
  if (g instanceof NextResponse) return g;
  const { mrn } = await params;
  if (!(await isEditable(mrn))) return forbidden(mrn); // enforced server-side regardless of UI
  const body = await req.json().catch(() => null);
  const { rec, errors } = validate(mrn, body?.record);
  if (!rec) return NextResponse.json({ error: "validation failed", errors }, { status: 422 });
  const before = await getRecord(mrn);
  const summary = summarize(before, rec);
  await upsertCohort(rec, g);

  let applied = "db-only", detail = "";
  if (localMode()) {
    try {
      const { syncLocal } = await import("@/lib/synthetic-local");
      detail = await syncLocal(rec);
      applied = "cohort.json+fhir";
    } catch (e) {
      detail = `local sync failed, saved to database only: ${(e as Error).message}`;
      await saveDbOnly(rec);
    }
  } else {
    await saveDbOnly(rec);
    detail = "Saved to database (no FHIR server in this environment). Download cohort.json and run scripts/synth_patients.py locally to load it into FHIR.";
  }
  await q(`INSERT INTO synthetic_edits (mrn, editor, summary, before, after, applied, detail) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [mrn, g, summary, before ? JSON.stringify(before) : null, JSON.stringify(rec), applied, detail.slice(0, 4000)]);
  return NextResponse.json({ ok: true, applied, summary, detail });
}
