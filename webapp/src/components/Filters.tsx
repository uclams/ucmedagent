/** Plain GET form: works without client JS. */
export function Filters({ fields, values }: {
  fields: { name: string; label: string; options: { v: string; label: string }[] }[];
  values: Record<string, string | undefined>;
}) {
  return (
    <form method="get" className="card p-3 mb-4 flex flex-wrap items-end gap-3">
      {fields.map((f) => (
        <label key={f.name} className="text-xs text-muted flex flex-col gap-1">
          {f.label}
          <select name={f.name} defaultValue={values[f.name] ?? ""} className="input">
            <option value="">All</option>
            {f.options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
          </select>
        </label>
      ))}
      <label className="text-xs text-muted flex flex-col gap-1">
        Search
        <input name="qs" defaultValue={values.qs ?? ""} className="input" placeholder="id, MRN or text" />
      </label>
      <button className="btn" type="submit">Apply</button>
    </form>
  );
}
