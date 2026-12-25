import sql from "mssql";

export const config: sql.config = {
  server: process.env.MSSQL_HOST ?? "localhost",
  user: process.env.MSSQL_USER ?? "sa",
  password: process.env.MSSQL_PASSWORD ?? "",
  database: process.env.MSSQL_DB ?? "master",
  options: { trustServerCertificate: true, encrypt: true },
  pool: { max: 16 },
};

let pool: sql.ConnectionPool | undefined;
export async function db(): Promise<sql.ConnectionPool> {
  if (!pool) pool = await new sql.ConnectionPool(config).connect();
  return pool;
}
export async function closeDb() { await pool?.close(); pool = undefined; }

export const SCHEMA = `
IF OBJECT_ID('daily_sales') IS NOT NULL DROP TABLE daily_sales;
IF OBJECT_ID('partners') IS NOT NULL DROP TABLE partners;
IF OBJECT_ID('app_users') IS NOT NULL DROP TABLE app_users;
IF OBJECT_ID('stores') IS NOT NULL DROP TABLE stores;
IF OBJECT_ID('districts') IS NOT NULL DROP TABLE districts;
CREATE TABLE districts (id INT PRIMARY KEY, name NVARCHAR(60) NOT NULL);
CREATE TABLE stores (id INT PRIMARY KEY, district_id INT NOT NULL REFERENCES districts(id), name NVARCHAR(80) NOT NULL, city NVARCHAR(60) NOT NULL);
CREATE TABLE partners (id INT PRIMARY KEY, store_id INT NOT NULL REFERENCES stores(id), name NVARCHAR(80) NOT NULL, role NVARCHAR(30) NOT NULL);
CREATE TABLE daily_sales (store_id INT NOT NULL REFERENCES stores(id), day DATE NOT NULL, revenue_cents BIGINT NOT NULL, transactions INT NOT NULL,
  mobile_orders INT NOT NULL, waste_cents INT NOT NULL, labor_hours DECIMAL(7,1) NOT NULL, CONSTRAINT pk_sales PRIMARY KEY (store_id, day));
CREATE INDEX ix_sales_day ON daily_sales(day) INCLUDE (revenue_cents, transactions, mobile_orders, waste_cents, labor_hours);
CREATE TABLE app_users (username NVARCHAR(40) PRIMARY KEY, salt VARBINARY(16) NOT NULL, hash VARBINARY(64) NOT NULL,
  role NVARCHAR(20) NOT NULL CHECK (role IN ('store_manager','district_manager','analyst')), store_id INT NULL, district_id INT NULL);
`;
