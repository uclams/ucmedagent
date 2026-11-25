import Link from "next/link";
import { directoryRows, filterDirectory, DIR_LABS, type DirFilters } from "@/lib/directory";
import { SPLITS, SPLIT_LABEL } from "@/lib/consts";
import { Val } from "@/components/Val";
import { RowLink } from "@/components/RowLink";
import { PageTitle } from "@/components/ui";
import { LAB_SOURCE } from "@/lib/refranges";

export const metadata = { title: "Patient Lists" };

const LISTS: { key: string; label: string; f: DirFilters }[] = [
  { key: "all", label: "All patients", f: {} },
  { key: "syn", label: "Synthetic cohort", f: { kind: "synthetic" } },
  { key: "syn-ab", label: "Synthetic · abnormal", f: { kind: "synthetic", abnormal: "abnormal" } },
  { key: "novel", label: "Step 3 · novel tasks", f: { split: "novel" } },
  { key: "new", label: "Step 1 · new patients", f: { split: "new_patient" } },
  { key: "reworded", label: "Step 2 · reworded tasks", f: { split: "reworded" } },
  { key: "held", label: "Stanford · held out, charted", f: { kind: "real", use: "held", data: "1" } },
  { key: "orig", label: "Stanford · original 300", f: { kind: "real", use: "used" } },
];
const LIST_KEYS = ["kind", "abnormal", "split", "use", "data"] as const;
const OTHER_KEYS = ["qs", "sex", "code"] as const;

const COUNT_COLS: [string, string][] = [["labs", "Labs"], ["vitals", "Vitals"], ["problems", "Probs"], ["meds", "Meds"], ["procs", "Procs"]];

export default async function PatientLists({ searchParams }: { searchParams: Promise<DirFilters> }) {
  const sp = await searchParams;
  const all = await directoryRows();
  const rows = filterDirectory(all, sp);
  const qsOf = (o: Partial<DirFilters>) => {
    const u = new URLSearchParams();
    Object.entries({ ...sp, ...o }).forEach(([k, v]) => v && u.set(k, String(v)));
    return u.toString();
  };
  const sortHref = (k: string) => `?${qsOf({ sort: k, dir: sp.sort === k && sp.dir !== "desc" ? "desc" : "asc" })}`;
  const sortMark = (k: string) => (sp.sort === k ? (sp.dir === "desc" ? " ↓" : " ↑") : "");
  const listHref = (f: DirFilters) => {
    const u = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
    return u.toString() ? `/ehr?${u}` : "/ehr";
  };
  const activeList = OTHER_KEYS.some((k) => sp[k])
    ? null
    : LISTS.find((l) => LIST_KEYS.every((k) => (l.f[k] ?? "") === (sp[k] ?? "")))?.key ?? null;
  const sel = (name: keyof DirFilters, label: string, opts: [string, string][]) => (
    <select name={name} defaultValue={sp[name] ?? ""} className="input" aria-label={label}>
      <option value="">{label}: all</option>
      {opts.map(([v, l]) => (
        <option key={v} value={v}>
          {label}: {l}
        </option>
      ))}
    </select>
  );
  const nSyn = rows.filter((r) => r.synthetic).length;
  const nAb = rows.filter((r) => r.abnormal).length;

  return (
    <div>
      <PageTitle
        title="Patient Lists"
        sub="Open a chart to see the record an agent works from. Synthetic patients are fictional; Stanford patients are de-identified."
      >
        <a className="btn" href={`/api/export/patients.csv?${qsOf({})}`}>
          Export CSV
        </a>
      </PageTitle>

      <div className="grid lg:grid-cols-[232px_minmax(0,1fr)] gap-3 items-start">
        <nav aria-label="Patient lists" className="card py-1.5 lg:sticky lg:top-[56px]">
          <div className="px-3 pt-1 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-subtle">Lists</div>
          {LISTS.map((l) => {
            const n = filterDirectory(all, l.f).length;
            const active = activeList === l.key;
            return (
              <Link
                key={l.key}
                href={listHref(l.f)}
                aria-current={active ? "page" : undefined}
                className={`mx-1.5 flex items-center gap-2 h-7 px-2 rounded-md text-[12.5px] ${
                  active ? "bg-accent-soft text-accent font-medium" : "text-fg hover:bg-panel-2"
                } ${n === 0 ? "opacity-50" : ""}`}
              >
                <span className="truncate">{l.label}</span>
                <span className={`ml-auto tnum text-[11.5px] ${active ? "text-accent" : "text-subtle"}`}>{n}</span>
              </Link>
            );
          })}
        </nav>

        <div className="min-w-0 grid gap-3">
          <form method="get" className="card px-3 py-2.5 flex flex-wrap items-center gap-2">
            <div className="relative">
              <svg className="absolute left-2 top-1/2 -translate-y-1/2 text-subtle" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input name="qs" defaultValue={sp.qs ?? ""} className="input w-60 !pl-7" placeholder="MRN, name or purpose" aria-label="Search patients" />
            </div>
            {sel("kind", "Type", [["synthetic", "Synthetic"], ["real", "Stanford"]])}
            {sel("sex", "Sex", [["female", "Female"], ["male", "Male"]])}
            {sel("abnormal", "Status", [["abnormal", "Abnormal"], ["normal", "Normal"]])}
            {sel("split", "Tasks", SPLITS.map((s) => [s, SPLIT_LABEL[s]]))}
            <input name="code" defaultValue={sp.code ?? ""} className="input w-32" placeholder="Code, e.g. MG" aria-label="Has code" />
            <label className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">
              <input type="checkbox" name="data" value="1" defaultChecked={!!sp.data} className="accent-[var(--accent)]" /> Has chart data
            </label>
            {sp.use && <input type="hidden" name="use" value={sp.use} />}
            {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
            {sp.dir && <input type="hidden" name="dir" value={sp.dir} />}
            <button className="btn btn-primary" type="submit">
              Apply
            </button>
            <Link className="btn btn-ghost" href="/ehr">
              Clear
            </Link>
            <span className="ml-auto text-[12px] text-muted tnum">
              {rows.length} patients · {nSyn} synthetic · {nAb} abnormal
            </span>
          </form>

          <div className="card overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <th>
                    <Link href={sortHref("name")}>Patient{sortMark("name")}</Link>
                  </th>
                  <th>
                    <Link href={sortHref("age")}>Age / sex{sortMark("age")}</Link>
                  </th>
                  <th>Type</th>
                  <th>
                    <Link href={sortHref("status")}>Status{sortMark("status")}</Link>
                  </th>
                  {COUNT_COLS.map(([k, l]) => (
                    <th key={k} className="num">
                      <Link href={sortHref(k)}>
                        {l}
                        {sortMark(k)}
                      </Link>
                    </th>
                  ))}
                  {DIR_LABS.map((c) => (
                    <th key={c} className="num">
                      {c}
                    </th>
                  ))}
                  <th>
                    <Link href={sortHref("tasks")}>Tasks{sortMark("tasks")}</Link>
                  </th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <RowLink key={r.mrn} href={`/ehr/${r.mrn}`}>
                    <td className="whitespace-nowrap">
                      <Link className="font-medium text-fg hover:text-accent" href={`/ehr/${r.mrn}`}>
                        {r.family}, {r.given}
                      </Link>
                      <div className="mono text-[11px] text-muted">{r.mrn}</div>
                    </td>
                    <td className="whitespace-nowrap tnum">
                      {r.age} {r.gender === "female" ? "F" : r.gender === "male" ? "M" : r.gender}
                    </td>
                    <td className="whitespace-nowrap">
                      {r.synthetic ? (
                        <span className="badge badge-synthetic">Synthetic</span>
                      ) : (
                        <span className="badge badge-neutral">{r.used ? "Original 300" : "Held out"}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap" title={r.abnormal_basis}>
                      {!r.has_data ? (
                        <span className="text-subtle">No chart data</span>
                      ) : r.abnormal ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="dot" style={{ background: "var(--bad)" }} aria-hidden />
                          Abnormal
                          {r.abnormal_codes.length > 0 && <span className="text-[11px] text-muted">{r.abnormal_codes.slice(0, 3).join(", ")}</span>}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-muted">
                          <span className="dot" style={{ background: "var(--ok)" }} aria-hidden />
                          Normal
                        </span>
                      )}
                    </td>
                    <td className="num text-muted">{r.n_labs || ""}</td>
                    <td className="num text-muted">{r.n_vitals || ""}</td>
                    <td className="num text-muted">{r.n_problems || ""}</td>
                    <td className="num text-muted">{r.n_meds || ""}</td>
                    <td className="num text-muted">{r.n_procs || ""}</td>
                    {DIR_LABS.map((c) => (
                      <td key={c} className="num whitespace-nowrap" title={r.latest[c] ? `resulted ${r.latest[c][1]}` : ""}>
                        {r.latest[c] ? <Val code={c} num={r.latest[c][0]} text={null} sex={r.gender} /> : ""}
                      </td>
                    ))}
                    <td className="whitespace-nowrap">
                      {(r.tasks ?? []).slice(0, 3).map((t) => (
                        <Link key={t.id} href={`/tasks/${t.id}`} className="inline-flex items-center gap-1 mr-2 link">
                          <span className="dot" style={{ background: `var(--split-${t.split})` }} aria-hidden />
                          {t.id}
                        </Link>
                      ))}
                      {(r.tasks?.length ?? 0) > 3 && <span className="text-subtle text-[11.5px]">+{r.tasks!.length - 3}</span>}
                    </td>
                    <td className="min-w-[260px] max-w-[420px] text-[12px] text-muted">
                      <span className="line-clamp-2" title={r.purpose ?? ""}>
                        {r.purpose ?? ""}
                      </span>
                    </td>
                  </RowLink>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="p-4 text-[12.5px] text-muted">No patients match these filters.</p>}
          </div>
          <p className="text-[11.5px] text-muted">
            Latest labs as of 11/13/2023 10:15. Flags use {LAB_SOURCE}.
          </p>
        </div>
      </div>
    </div>
  );
}
