/** The only metrics anyone (people or the AI helper) can ask for, each a fixed SQL expression. */
export const METRICS = {
  revenue: { sql: "SUM(d.revenue_cents) / 100.0", label: "revenue ($)" },
  transactions: { sql: "SUM(d.transactions)", label: "transactions" },
  mobile_share: { sql: "CAST(SUM(d.mobile_orders) AS FLOAT) / NULLIF(SUM(d.transactions), 0)", label: "mobile order share" },
  waste: { sql: "SUM(d.waste_cents) / 100.0", label: "waste ($)" },
  sales_per_labor_hour: { sql: "SUM(d.revenue_cents) / 100.0 / NULLIF(SUM(d.labor_hours), 0)", label: "sales per labor hour ($)" },
} as const;
export type Metric = keyof typeof METRICS;
export const GROUPS = { store: "s.id, s.name", district: "s.district_id", day: "d.day", none: "" } as const;
export type Group = keyof typeof GROUPS;
