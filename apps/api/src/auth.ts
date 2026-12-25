import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import sql from "mssql";
import { db } from "./db.js";

export type Role = "store_manager" | "district_manager" | "analyst";
export type Caller = { user: string; role: Role; storeId: number | null; districtId: number | null };

const SECRET = process.env.JWT_SECRET ?? crypto.randomBytes(32).toString("hex");

export function hashPassword(password: string, salt = crypto.randomBytes(16)) {
  return { salt, hash: crypto.scryptSync(password, salt, 64) };
}

export async function login(username: string, password: string): Promise<string | null> {
  const r = await (await db()).request().input("u", sql.NVarChar(40), username)
    .query("SELECT salt, hash, role, store_id, district_id FROM app_users WHERE username = @u");
  const row = r.recordset[0];
  // Hash even for unknown users so response time does not reveal which usernames exist.
  const salt: Buffer = row?.salt ?? Buffer.alloc(16);
  const expected: Buffer = row?.hash ?? Buffer.alloc(64);
  const ok = crypto.timingSafeEqual(crypto.scryptSync(password, salt, 64), expected) && !!row;
  if (!ok) return null;
  const caller: Caller = { user: username, role: row.role, storeId: row.store_id, districtId: row.district_id };
  return jwt.sign(caller, SECRET, { algorithm: "HS256", expiresIn: "1h" });
}

export function verify(header: string | undefined): Caller | null {
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const c = jwt.verify(header.slice(7), SECRET, { algorithms: ["HS256"] }) as Caller;
    return { user: c.user, role: c.role, storeId: c.storeId, districtId: c.districtId };
  } catch {
    return null;
  }
}

/**
 * Governed data: every query that touches store data gets this predicate added on the server.
 * Store managers see their store, district managers their district, analysts all stores.
 */
export function storeScope(c: Caller, alias = "s"): { where: string; bind: (r: sql.Request) => sql.Request } {
  if (c.role === "store_manager") return { where: `${alias}.id = @scopeStore`, bind: (r) => r.input("scopeStore", sql.Int, c.storeId) };
  if (c.role === "district_manager") return { where: `${alias}.district_id = @scopeDistrict`, bind: (r) => r.input("scopeDistrict", sql.Int, c.districtId) };
  return { where: "1 = 1", bind: (r) => r };
}

/** Partner names are personal data: only managers of that partner's store or district see them. */
export const canSeeNames = (c: Caller) => c.role !== "analyst";
