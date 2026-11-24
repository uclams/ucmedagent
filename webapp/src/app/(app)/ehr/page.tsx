import Link from "next/link";
import { directory, DIR_LABS, type DirFilters } from "@/lib/directory";
import { SPLITS, SPLIT_LABEL } from "@/lib/consts";
import { Val } from "@/components/Val";
import { RowLink } from "@/components/RowLink";
import { LAB_SOURCE } from "@/lib/refranges";

const COLS: [string, string][] = [["mrn", "MRN"], ["name", "Name"], ["age", "Age/Sex"], ["", "Race"], ["", "Type"], ["status", "Status"],
  ["labs", "Labs"], ["vitals", "Vitals"], ["problems", "Probs"], ["meds", "Meds"], ["procs", "Procs"]];

export default async function PatientLists({ searchParams }: { searchParams: Promise<DirFilters> }) {
  const sp = await searchParams;
  const rows = await directory(sp);
  const qsOf = (o: Partial<DirFilters>) => {
    const u = new URLSearchParams();
    Object.entries({ ...sp, ...o }).forEach(([k, v]) => v && u.set(k, String(v)));
    return u.toString();
  };
  const sortHref = (k: string) => `?${qsOf({ sort: k, dir: sp.sort === k && sp.dir !== "desc" ? "desc" : "asc" })}`;
  const sel = (name: keyof DirFilters, label: string, opts: [string, string][]) => (
    <label className="flex flex-col gap-0.5 text-[11px] text-muted">{label}
      <select name={name} defaultValue={sp[name] ?? ""} className="input"><option value="">All</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </label>
  );
  const nSyn = rows.filter((r) => r.synthetic).length, nAb = rows.filter((r) => r.abnormal).length;
  return (
    <div>
      <div className="flex flex-wrap items-end gap-2 mb-2">
        <div>
          <h1 className="text-[17px] font-bold tracking-tight">Patient Lists</h1>
          <p className="text-[12px] text-muted">Click any patient row to open their clinical workstation chart. Status: synthetic = cohort design; real = latest lab within 24h outside NBME range.</p>
        </div>
        <a className="btn ml-auto" href={`/api/export/patients.csv?${qsOf({})}`}>Export this view (CSV)</a>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mb-2 text-[11.5px]">
        <span className="font-semibold text-muted mr-1">Quick lists:</span>
        <Link href="/ehr" className={`btn !py-0.5 !text-[11.5px] ${!sp.kind && !sp.abnormal && !sp.split && !sp.use ? "btn-primary" : ""}`}>All Patients</Link>
        <Link href="/ehr?kind=synthetic" className={`btn !py-0.5 !text-[11.5px] ${sp.kind === "synthetic" && !sp.abnormal ? "btn-primary" : ""}`}>Synthetic Cohort (50)</Link>
        <Link href="/ehr?kind=synthetic&abnormal=abnormal" className={`btn !py-0.5 !text-[11.5px] ${sp.kind === "synthetic" && sp.abnormal === "abnormal" ? "btn-primary" : ""}`}>Abnormal Synthetic Cases (10)</Link>
        <Link href="/ehr?split=novel" className={`btn !py-0.5 !text-[11.5px] ${sp.split === "novel" ? "btn-primary" : ""}`}>Step 3 Novel Task Patients</Link>
        <Link href="/ehr?kind=real&use=held&data=1" className={`btn !py-0.5 !text-[11.5px] ${sp.use === "held" && sp.data === "1" ? "btn-primary" : ""}`}>Held-Out Real w/ Charts (2)</Link>
      </div>
      <form method="get" className="card p-2 mb-2 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-0.5 text-[11px] text-muted">Search
          <input name="qs" defaultValue={sp.qs ?? ""} className="input w-56" placeholder="MRN, name or purpose" /></label>
        {sel("kind", "Type", [["synthetic", "Synthetic"], ["real", "Real (Stanford)"]])}
        {sel("use", "Benchmark use", [["used", "Used by original 300"], ["held", "Held out"]])}
        {sel("sex", "Sex", [["female", "Female"], ["male", "Male"]])}
        {sel("abnormal", "Status", [["abnormal", "Abnormal only"], ["normal", "Normal only"]])}
        {sel("split", "Has task in split", SPLITS.map((s) => [s, SPLIT_LABEL[s]]))}
        <label className="flex flex-col gap-0.5 text-[11px] text-muted">Has code
          <input name="code" defaultValue={sp.code ?? ""} className="input w-28" placeholder="e.g. MG, N17.9" /></label>
        <label className="flex items-center gap-1 text-[12px] pb-1"><input type="checkbox" name="data" value="1" defaultChecked={!!sp.data} /> has chart data</label>
        {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}{sp.dir && <input type="hidden" name="dir" value={sp.dir} />}
        <button className="btn btn-primary" type="submit">Search</button>
        <Link className="btn" href="/ehr">Clear</Link>
        <span className="ml-auto text-[11px] text-muted pb-1">{rows.length} patients · {nSyn} synthetic · {nAb} abnormal</span>
      </form>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead>
            <tr>
              {COLS.map(([k, l]) => <th key={l} className={["labs", "vitals", "problems", "meds", "procs"].includes(k) ? "num" : ""}>
                {k ? <Link href={sortHref(k)}>{l}{sp.sort === k ? (sp.dir === "desc" ? " ▼" : " ▲") : ""}</Link> : l}</th>)}
              {DIR_LABS.map((c) => <th key={c} className="num">{c}</th>)}
              <th><Link href={sortHref("tasks")}>Tasks</Link></th><th>Purpose</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <RowLink key={r.mrn} href={`/ehr/${r.mrn}`}>
                <td className="whitespace-nowrap"><Link className="link font-medium" href={`/ehr/${r.mrn}`}>{r.mrn}</Link></td>
                <td className="whitespace-nowrap">{r.family}, {r.given}</td>
                <td className="whitespace-nowrap">{r.age} {r.gender === "female" ? "F" : r.gender === "male" ? "M" : r.gender}</td>
                <td className="whitespace-nowrap">{r.race ?? ""}</td>
                <td className="whitespace-nowrap">
                  {r.synthetic ? <span className="rounded-sm px-1 py-px text-[10px] font-bold text-white" style={{ background: "#7a3fd1" }}>SYNTHETIC</span>
                    : <span className="text-muted">{r.used ? "orig 300" : "held out"}</span>}
                </td>
                <td className="whitespace-nowrap" title={r.abnormal_basis}>
                  {!r.has_data ? <span className="text-muted">no data</span> : r.abnormal
                    ? <span className="flag-h">Abnormal{r.abnormal_codes.length ? <span className="font-normal text-[10px]"> ({r.abnormal_codes.slice(0, 3).join(", ")})</span> : null}</span>
                    : <span className="text-ok">Normal</span>}
                </td>
                <td className="num">{r.n_labs || ""}</td><td className="num">{r.n_vitals || ""}</td><td className="num">{r.n_problems || ""}</td>
                <td className="num">{r.n_meds || ""}</td><td className="num">{r.n_procs || ""}</td>
                {DIR_LABS.map((c) => <td key={c} className="num whitespace-nowrap" title={r.latest[c] ? `resulted ${r.latest[c][1]}` : ""}>
                  {r.latest[c] ? <Val code={c} num={r.latest[c][0]} text={null} sex={r.gender} /> : ""}</td>)}
                <td className="whitespace-nowrap">{(r.tasks ?? []).slice(0, 4).map((t) => (
                  <Link key={t.id} href={`/tasks/${t.id}`} className="link mr-1.5" style={{ color: `var(--split-${t.split})` }}>{t.id}</Link>))}
                  {(r.tasks?.length ?? 0) > 4 && <span className="text-muted">+{r.tasks!.length - 4}</span>}</td>
                <td className="min-w-[240px] text-[11px]">{r.purpose ?? ""}</td>
              </RowLink>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-3 text-[12px] text-muted">No patients match.</p>}
      </div>
      <p className="text-[11px] text-muted mt-1">Latest labs as of 11/13/2023 10:15 (any date). H/L: {LAB_SOURCE}.</p>
    </div>
  );
}
