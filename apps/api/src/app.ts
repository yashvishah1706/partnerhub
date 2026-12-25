import express from "express";
import { buildSchema, GraphQLError } from "graphql";
import { createHandler } from "graphql-http/lib/use/express";
import { Caller, login, verify } from "./auth.js";
import { ask, LanguageModel } from "./agent.js";
import { Forbidden, MAX_LIMIT, partners, runPlan, storeSummary, stores } from "./queries.js";
import { METRICS } from "./metrics.js";

export const typeDefs = `
  enum Metric { ${Object.keys(METRICS).join(" ")} }
  type Me { user: String!, role: String!, storeId: Int, districtId: Int }
  type Store { id: Int!, name: String!, city: String!, districtId: Int! }
  type DayRevenue { day: String!, revenue: Float! }
  type Summary { store: Store!, revenue: Float, transactions: Int, mobileShare: Float, waste: Float, salesPerLaborHour: Float, daily: [DayRevenue!]! }
  type StoreValue { id: Int!, name: String!, value: Float }
  type Partner { id: Int!, role: String!, name: String }
  type Answer { ok: Boolean!, message: String! }
  type Query {
    me: Me!
    stores: [Store!]!
    storeSummary(storeId: Int!, from: String!, to: String!): Summary!
    topStores(metric: Metric!, days: Int!, limit: Int = 10, ascending: Boolean = false): [StoreValue!]!
    partners(storeId: Int!): [Partner!]!
    ask(question: String!): Answer!
  }`;

export function createApp(model: LanguageModel, asOf = "2026-11-30") {
  const schema = buildSchema(typeDefs);
  const wrap = <T>(f: () => Promise<T>) => f().catch((e) => {
    throw e instanceof Forbidden ? new GraphQLError(e.message, { extensions: { code: "FORBIDDEN" } }) : e;
  });
  const root = {
    me: (_: unknown, c: Caller) => c,
    stores: (_: unknown, c: Caller) => stores(c),
    storeSummary: (a: { storeId: number; from: string; to: string }, c: Caller) => wrap(() => storeSummary(c, a.storeId, a.from, a.to)),
    topStores: (a: { metric: keyof typeof METRICS; days: number; limit: number; ascending: boolean }, c: Caller) =>
      wrap(() => runPlan(c, { metric: a.metric, groupBy: "store", days: a.days, sort: a.ascending ? "asc" : "desc", limit: Math.min(a.limit, MAX_LIMIT) }, asOf)),
    partners: (a: { storeId: number }, c: Caller) => wrap(() => partners(c, a.storeId)),
    ask: (a: { question: string }, c: Caller) => ask(model, c, a.question, asOf),
  };

  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "20kb" }));
  app.use((_, res, next) => { res.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" }); next(); });
  app.get("/health", (_, res) => { res.json({ ok: true }); });

  const failures = new Map<string, { n: number; until: number }>();
  app.post("/auth/login", async (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== "string" || typeof password !== "string") return void res.status(400).json({ error: "username and password required" });
    const f = failures.get(username);
    if (f && f.n >= 5 && Date.now() < f.until) return void res.status(429).json({ error: "too many attempts; try again in a minute" });
    const token = await login(username, password);
    if (!token) {
      failures.set(username, { n: (f?.n ?? 0) + 1, until: Date.now() + 60_000 });
      return void res.status(401).json({ error: "wrong username or password" });
    }
    failures.delete(username);
    res.json({ token });
  });

  app.all("/graphql", (req, res, next) => {
    const caller = verify(req.headers.authorization);
    if (!caller) return void res.status(401).json({ errors: [{ message: "sign in first" }] });
    (req as unknown as { caller: Caller }).caller = caller;
    next();
  }, createHandler({ schema, rootValue: root, context: (req) => (req.raw as unknown as { caller: Caller }).caller }));
  return app;
}
