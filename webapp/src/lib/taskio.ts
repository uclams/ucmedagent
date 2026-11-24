import "server-only";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";
import { q } from "@/lib/db";
import { NOW_STR, TASK_COLUMNS } from "@/lib/consts";

export type TaskIn = Record<string, unknown> & { id: string; instruction: string; context: string; eval_MRN?: string; sol?: unknown };
export type RowResult = { row: number; id: string; task: TaskIn | null; errors: string[]; warnings: string[] };

const LOOKUP = new Set([
  "task1", "task2", "task4", "task6", "task7",
  "task12", "task14", "task15", "task16", "task17", "task18", "task19", "task20", "task21", "task22",
]);

export function tasksToCsv(tasks: Record<string, unknown>[]): string {
  const rows = tasks.map((t) => {
    const id = String(t.id);
    return {
      ...Object.fromEntries(TASK_COLUMNS.map((c) => [c, t[c] ?? ""])),
      sol: t.sol !== undefined && t.sol !== null ? JSON.stringify(t.sol) : "",
      variant_tags: Array.isArray(t.variant_tags) ? (t.variant_tags as string[]).join(";") : "",
      base_type: t.base_type ?? id.split("_")[0],
      kind: t.kind ?? (LOOKUP.has(id.split("_")[0]) ? "lookup" : "action"),
    };
  });
  return stringify(rows, { header: true, columns: TASK_COLUMNS });
}

/** Parse uploaded CSV or JSON into raw task objects (CSV columns = TASK_COLUMNS, like the team sheet). */
export function parseTaskUpload(text: string, filename: string): { raw: Record<string, unknown>[]; parseError?: string } {
  try {
    if (filename.toLowerCase().endsWith(".json") || text.trimStart().startsWith("[")) {
      const j = JSON.parse(text);
      if (!Array.isArray(j)) return { raw: [], parseError: "JSON must be a list of task objects" };
      return { raw: j };
    }
    const recs = parse(text, { columns: true, skip_empty_lines: true, trim: true, bom: true }) as Record<string, string>[];
    return {
      raw: recs.map((r) => {
        const o: Record<string, unknown> = { ...r };
        if (r.sol) { try { o.sol = JSON.parse(r.sol); } catch { o.__solError = true; } } else delete o.sol;
        o.variant_tags = r.variant_tags ? r.variant_tags.split(";").filter(Boolean) : [];
        for (const k of Object.keys(o)) if (o[k] === "" && k !== "context") delete o[k];
        return o;
      }),
    };
  } catch (e) {
    return { raw: [], parseError: `Could not parse file: ${(e as Error).message}` };
  }
}

export async function validateTasks(raw: Record<string, unknown>[]): Promise<RowResult[]> {
  const used = new Set((await q<{ mrn: string }>(`SELECT mrn FROM patients WHERE used`)).map((r) => r.mrn));
  const known = new Set((await q<{ mrn: string }>(`SELECT mrn FROM patients`)).map((r) => r.mrn));
  const frozen = new Set((await q<{ id: string }>(`SELECT id FROM tasks`)).map((r) => r.id));
  const seen = new Map<string, number>();
  return raw.map((r, i) => {
    const errors: string[] = [], warnings: string[] = [];
    const id = String(r.id ?? "").trim();
    const prefix = id.split("_")[0];
    if (!id) errors.push("missing id");
    else if (!/^task\d+_[A-Za-z0-9]+$/.test(id)) errors.push("id must look like taskN_xxx (prefix picks the grader)");
    if (seen.has(id)) errors.push(`duplicate id (also row ${seen.get(id)})`);
    seen.set(id, i + 2);
    if (frozen.has(id)) warnings.push("id already exists in the frozen task set; will be stored as a draft only");
    if (!r.instruction) errors.push("missing instruction");
    if (r.context === undefined) errors.push("missing context (use empty string for none)");
    if (prefix !== "task1" && !r.eval_MRN) errors.push("eval_MRN required (except task1)");
    if (prefix === "task1" && (!Array.isArray(r.sol) || !r.sol.length)) errors.push('task1 needs sol as JSON, e.g. ["S1234567"]');
    if (r.__solError) errors.push("sol is not valid JSON");
    if (prefix !== "task1" && typeof r.context === "string" && !r.context.includes(NOW_STR)) errors.push(`context must include the fixed clock "It's ${NOW_STR} now."`);
    const mrns = [r.eval_MRN, ...(Array.isArray(r.sol) ? r.sol : [])].filter((m): m is string => typeof m === "string" && /^S\d{7}$/.test(m));
    for (const m of mrns) {
      if (!known.has(m)) errors.push(`patient ${m} is not on the FHIR server`);
      if (used.has(m) && r.split === "new_patient") errors.push(`patient ${m} is used by the original 300 tasks (not allowed for new_patient)`);
      else if (used.has(m) && r.split === "reworded") warnings.push(`patient ${m} is an original-task patient (fine if paired on purpose)`);
    }
    if (!["original", "new_patient", "reworded", "novel", undefined].includes(r.split as string)) warnings.push(`unknown split "${r.split}"`);
    const task = errors.length ? null : (Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith("__"))) as TaskIn);
    return { row: i + 2, id, task, errors, warnings };
  });
}
