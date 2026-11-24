import "server-only";
import type { SynRecord } from "@/lib/synthetic";

/**
 * Local mode only (Node, not Workers): webapp/scripts/sync_synthetic_patient.py writes the record into
 * data/synthetic/cohort.json (Python json, so formatting matches synth_patients.py), re-loads the patient into FHIR with
 * scripts/synth_patients.py's own resources() builder, then refreshes chart rows + summary.
 */
export async function syncLocal(rec: SynRecord): Promise<string> {
  const path = await import("node:path");
  const { execFile } = await import("node:child_process");
  const root = process.env.REPO_ROOT ?? path.resolve(process.cwd(), "..");
  const py = process.env.PYTHON ?? path.join(root, ".venv/bin/python");
  const script = path.join(root, "webapp/scripts/sync_synthetic_patient.py");
  return new Promise<string>((resolve, reject) => {
    const child = execFile(
      py,
      [script, rec.mrn, "--record-stdin", "--fhir", process.env.FHIR_API_BASE!],
      { cwd: root, env: { ...process.env }, timeout: 180_000 },
      (err, stdout, stderr) => (err ? reject(new Error(`${err.message}\n${stderr}`)) : resolve(stdout.trim())),
    );
    child.stdin?.end(JSON.stringify(rec));
  });
}
