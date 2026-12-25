import sql from "mssql";
import { db, SCHEMA } from "./db.js";
import { hashPassword } from "./auth.js";

/** Test data: 30 districts, 300 stores, 9,000 partners, a year of daily sales per store. */
export const TEST_USERS = { manager: ["sm_store7", "test-pass-store7"], district: ["dm_district3", "test-pass-district3"], analyst: ["analyst1", "test-pass-analyst1"] } as const;

export async function seed(days = 365, end = "2026-11-30") {
  const pool = await db();
  await pool.request().batch(SCHEMA);
  let x = 7;
  const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const districts = new sql.Table("districts"); districts.columns.add("id", sql.Int, { nullable: false }); districts.columns.add("name", sql.NVarChar(60), { nullable: false });
  for (let d = 1; d <= 30; d++) districts.rows.add(d, `District ${d}`);
  const stores = new sql.Table("stores");
  stores.columns.add("id", sql.Int, { nullable: false }); stores.columns.add("district_id", sql.Int, { nullable: false });
  stores.columns.add("name", sql.NVarChar(80), { nullable: false }); stores.columns.add("city", sql.NVarChar(60), { nullable: false });
  const cities = ["Seattle", "Tacoma", "Bellevue", "Portland", "Spokane", "Boise"];
  for (let s = 1; s <= 300; s++) stores.rows.add(s, 1 + ((s - 1) % 30), `Store ${s}`, cities[s % cities.length]);
  const partners = new sql.Table("partners");
  partners.columns.add("id", sql.Int, { nullable: false }); partners.columns.add("store_id", sql.Int, { nullable: false });
  partners.columns.add("name", sql.NVarChar(80), { nullable: false }); partners.columns.add("role", sql.NVarChar(30), { nullable: false });
  const roles = ["barista", "barista", "barista", "shift supervisor", "store manager"];
  for (let p = 1; p <= 9000; p++) partners.rows.add(p, 1 + ((p - 1) % 300), `Partner ${p}`, roles[p % roles.length]);
  const sales = new sql.Table("daily_sales");
  sales.columns.add("store_id", sql.Int, { nullable: false }); sales.columns.add("day", sql.Date, { nullable: false });
  sales.columns.add("revenue_cents", sql.BigInt, { nullable: false }); sales.columns.add("transactions", sql.Int, { nullable: false });
  sales.columns.add("mobile_orders", sql.Int, { nullable: false }); sales.columns.add("waste_cents", sql.Int, { nullable: false });
  sales.columns.add("labor_hours", sql.Decimal(7, 1), { nullable: false });
  const last = new Date(end + "T00:00:00Z");
  for (let s = 1; s <= 300; s++) {
    const size = 0.6 + rnd() * 0.9;
    for (let i = 0; i < days; i++) {
      const day = new Date(last.getTime() - i * 86400000);
      const t = Math.round(size * (400 + 120 * rnd()) * (day.getUTCDay() % 6 === 0 ? 1.15 : 1));
      sales.rows.add(s, day, Math.round(t * (650 + rnd() * 250)), t, Math.round(t * (0.25 + rnd() * 0.2)), Math.round(t * (20 + rnd() * 30)), Math.round(size * (90 + rnd() * 20) * 10) / 10);
    }
  }
  for (const t of [districts, stores, partners, sales]) await pool.request().bulk(t);
  const users: [string, string, string, number | null, number | null][] = [
    [...TEST_USERS.manager, "store_manager", 7, null], [...TEST_USERS.district, "district_manager", null, 3], [...TEST_USERS.analyst, "analyst", null, null]];
  for (const [u, pw, role, store, district] of users) {
    const { salt, hash } = hashPassword(pw);
    await pool.request().input("u", u).input("s", sql.VarBinary(16), salt).input("h", sql.VarBinary(64), hash).input("r", role)
      .input("st", sql.Int, store).input("d", sql.Int, district)
      .query("INSERT INTO app_users VALUES (@u, @s, @h, @r, @st, @d)");
  }
}
