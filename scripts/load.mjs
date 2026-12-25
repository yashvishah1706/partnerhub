// Load check: signed-in GraphQL dashboard queries against the running API on SQL Server.
const API = process.env.API ?? "http://localhost:4000";
const tok = async (u, p) => (await (await fetch(API + "/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: u, password: p }) })).json()).token;
const tokens = [await tok("sm_store7", "test-pass-store7"), await tok("dm_district3", "test-pass-district3"), await tok("analyst1", "test-pass-analyst1")];
const Q = `query($id:Int!){ storeSummary(storeId:$id, from:"2026-11-01", to:"2026-11-30"){ revenue transactions daily{ day revenue } } topStores(metric: revenue, days: 30, limit: 10){ id value } }`;
const N = 3000, C = 20, lat = []; let errors = 0, i = 0;
const t0 = performance.now();
await Promise.all(Array.from({ length: C }, async () => {
  while (i < N) {
    const k = i++ % 3, id = k === 0 ? 7 : k === 1 ? 3 + 30 * (i % 10) : 1 + (i % 300);
    const s = performance.now();
    const r = await fetch(API + "/graphql", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${tokens[k]}` }, body: JSON.stringify({ query: Q, variables: { id } }) });
    const b = await r.json(); if (!r.ok || b.errors) errors++;
    lat.push(performance.now() - s);
  }
}));
lat.sort((a, b) => a - b);
console.log(`${N} requests, ${(N / ((performance.now() - t0) / 1000)).toFixed(0)}/s, p50 ${lat[N / 2 | 0].toFixed(1)} ms, p95 ${lat[N * 0.95 | 0].toFixed(1)} ms, errors ${errors}`);
