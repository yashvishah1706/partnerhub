# PartnerHub

An internal store data app: a React dashboard built from a shared, accessible component library, a Node/Express GraphQL API on SQL Server with sign-in, and an "ask your data" helper whose answers are checked before anyone sees them. One npm workspaces monorepo, with CI.

```
packages/ui   shared React components: Button, StatCard, sortable DataTable, BarChart (each with tests)
apps/api      Express + GraphQL over SQL Server, JWT sign-in, access rules, the ask helper
apps/web      React + TypeScript dashboard (Vite), component tests, Chrome + axe browser test
scripts       planted-bug check and load test
```

## Who sees what (enforced on the server, in every query)

| Role | Stores | Partner names |
|---|---|---|
| Store manager | their own store | yes |
| District manager | the stores in their district | yes |
| Analyst | all stores | hidden |

## The ask helper

The language model never writes SQL. It returns a small JSON plan (metric, grouping, days, stores, sort, limit). The API accepts only known metrics and fields, caps days and rows, refuses stores the caller can't see, then builds a parameterized query with the caller's access rule always added. If the model is down, the dashboard keeps working. Tests use a scripted model; `AzureOpenAIModel` in `apps/api/src/agent.ts` connects a real Azure OpenAI deployment when `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_DEPLOYMENT` and `AZURE_OPENAI_KEY` are set (not run here).

## Results (local run, test data: 300 stores, 30 districts, 9,000 partners, 109,500 daily sales rows)

- 28 tests pass (8 component, 4 dashboard, 16 API against real SQL Server)
- 10/10 planted security bugs caught (`scripts/planted_api.sh`), for example removing a store limit, showing analysts names, or skipping the token signature check
- Chrome with axe: 0 accessibility violations on sign-in and dashboard for all three roles; each role saw only its own data
- Hostile model replies (raw SQL, unknown metric, extra `where` field, SQL in the grouping) all refused; tables unchanged
- Load: 3,000 signed-in dashboard requests, 270/s, p95 115 ms, 0 errors; a date index cut the analyst ranking query from 11.4 ms to 5.8 ms median

## Run it

```bash
docker run -d --name phsql -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='<your password>' -p 1433:1433 mcr.microsoft.com/mssql/server:2022-latest
npm ci
export MSSQL_PASSWORD='<your password>' JWT_SECRET='<any long random string>'
(cd apps/api && npx tsx scripts/seed.ts && npm start)    # API on :4000
(cd apps/web && npm run dev)                             # dashboard on :5173
npm test
```

Test sign-ins: `sm_store7`, `dm_district3`, `analyst1` (passwords in `apps/api/src/seed.ts`; test data only).

## Limits

Test data only, no real store data. The real model connection is written but not run. No Databricks or Azure deployment.
