import sql from "mssql";
import { db } from "./db.js";
import { Caller, storeScope, canSeeNames } from "./auth.js";
import { GROUPS, Group, METRICS, Metric } from "./metrics.js";

export class Forbidden extends Error {}
export const MAX_LIMIT = 50, MAX_DAYS = 365;

export type Plan = { metric: Metric; groupBy: Group; days: number; storeIds?: number[]; sort: "asc" | "desc"; limit: number };

/** Runs a plan with the caller's scope always applied; it can only narrow what the caller may see, never widen it. */
export async function runPlan(c: Caller, p: Plan, asOf: string) {
  const scope = storeScope(c);
  const r = scope.bind((await db()).request())
    .input("to", sql.Date, asOf)
    .input("days", sql.Int, Math.min(Math.max(1, p.days), MAX_DAYS))
    .input("lim", sql.Int, Math.min(Math.max(1, p.limit), MAX_LIMIT));
  let storeFilter = "";
  if (p.storeIds?.length) {
    p.storeIds.slice(0, 50).forEach((id, i) => r.input(`st${i}`, sql.Int, id));
    storeFilter = ` AND s.id IN (${p.storeIds.slice(0, 50).map((_, i) => `@st${i}`).join(",")})`;
  }
  const group = GROUPS[p.groupBy];
  const select = group ? `${group}, ${METRICS[p.metric].sql} AS value` : `${METRICS[p.metric].sql} AS value`;
  const text = `SELECT TOP (@lim) ${select} FROM daily_sales d JOIN stores s ON s.id = d.store_id
    WHERE ${scope.where}${storeFilter} AND d.day > DATEADD(day, -@days, @to) AND d.day <= @to
    ${group ? `GROUP BY ${group} ORDER BY value ${p.sort === "asc" ? "ASC" : "DESC"}` : ""}`;
  return (await r.query(text)).recordset;
}

export async function storeSummary(c: Caller, storeId: number, from: string, to: string) {
  const scope = storeScope(c);
  const r = scope.bind((await db()).request()).input("id", sql.Int, storeId).input("from", sql.Date, from).input("to", sql.Date, to);
  const allowed = await r.query(`SELECT s.id, s.name, s.city FROM stores s WHERE s.id = @id AND ${scope.where}`);
  if (!allowed.recordset.length) throw new Forbidden("You can't view this store.");
  const totals = await r.query(`SELECT SUM(revenue_cents) / 100.0 AS revenue, SUM(transactions) AS transactions,
      CAST(SUM(mobile_orders) AS FLOAT) / NULLIF(SUM(transactions), 0) AS mobileShare, SUM(waste_cents) / 100.0 AS waste,
      SUM(revenue_cents) / 100.0 / NULLIF(SUM(labor_hours), 0) AS salesPerLaborHour
      FROM daily_sales WHERE store_id = @id AND day BETWEEN @from AND @to`);
  const days = await r.query(`SELECT CONVERT(varchar(10), day, 23) AS day, revenue_cents / 100.0 AS revenue FROM daily_sales
      WHERE store_id = @id AND day BETWEEN @from AND @to ORDER BY day`);
  return { store: allowed.recordset[0], ...totals.recordset[0], daily: days.recordset };
}

export async function partners(c: Caller, storeId: number) {
  const scope = storeScope(c);
  const r = scope.bind((await db()).request()).input("id", sql.Int, storeId);
  const rows = await r.query(`SELECT p.id, p.name, p.role FROM partners p JOIN stores s ON s.id = p.store_id WHERE s.id = @id AND ${scope.where} ORDER BY p.id`);
  if (!rows.recordset.length) {
    const exists = await (await db()).request().input("id", sql.Int, storeId).query("SELECT 1 FROM stores WHERE id = @id");
    if (exists.recordset.length) throw new Forbidden("You can't view this store.");
  }
  const names = canSeeNames(c);
  return rows.recordset.map((p) => ({ id: p.id, role: p.role, name: names ? p.name : null }));
}

export async function stores(c: Caller) {
  const scope = storeScope(c);
  return (await scope.bind((await db()).request()).query(`SELECT s.id, s.name, s.city, s.district_id AS districtId FROM stores s WHERE ${scope.where} ORDER BY s.id`)).recordset;
}
