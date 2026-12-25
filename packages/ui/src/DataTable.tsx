import { useMemo, useState } from "react";
export type Column<T> = { key: keyof T & string; header: string; numeric?: boolean; format?: (v: T[keyof T]) => string };
export type DataTableProps<T> = { caption: string; columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string | number };

/** Sortable table: headers are buttons, and aria-sort tells assistive tech the current order. */
export function DataTable<T>({ caption, columns, rows, rowKey }: DataTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; dir: "ascending" | "descending" } | null>(null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const m = sort.dir === "ascending" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = a[sort.key as keyof T], y = b[sort.key as keyof T];
      if (x == null) return 1; if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * m;
    });
  }, [rows, sort]);
  const toggle = (key: string) => setSort((s) => (s?.key === key && s.dir === "ascending" ? { key, dir: "descending" } : { key, dir: "ascending" }));
  return (
    <table className="ph-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key} scope="col" aria-sort={sort?.key === c.key ? sort.dir : "none"} className={c.numeric ? "num" : undefined}>
              <button type="button" onClick={() => toggle(c.key)}>{c.header}</button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted.length === 0 && <tr><td colSpan={columns.length}>No rows</td></tr>}
        {sorted.map((r) => (
          <tr key={rowKey(r)}>
            {columns.map((c) => <td key={c.key} className={c.numeric ? "num" : undefined}>{c.format ? c.format(r[c.key]) : r[c.key] == null ? "—" : String(r[c.key])}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
