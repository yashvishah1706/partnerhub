import { FormEvent, useEffect, useState } from "react";
import { BarChart, Button, DataTable, StatCard } from "@partnerhub/ui";
import { Api } from "./api";

type Me = { user: string; role: string; storeId: number | null; districtId: number | null };
type Store = { id: number; name: string; city: string; districtId: number };
type Summary = { revenue: number; transactions: number; mobileShare: number; waste: number; salesPerLaborHour: number; daily: { day: string; revenue: number }[] };
type Partner = { id: number; role: string; name: string | null };
const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const ROLE: Record<string, string> = { store_manager: "Store manager", district_manager: "District manager", analyst: "Analyst" };

function Login({ onDone }: { onDone: (a: Api) => void }) {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    const f = new FormData(e.currentTarget);
    try { onDone(await Api.login(String(f.get("username")), String(f.get("password")))); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  return (
    <main className="login"><h1>PartnerHub</h1>
      <form onSubmit={submit} aria-describedby={error ? "login-error" : undefined}>
        <label htmlFor="u">Username</label><input id="u" name="username" autoComplete="username" required />
        <label htmlFor="p">Password</label><input id="p" name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" busy={busy}>Sign in</Button>
        {error && <p id="login-error" role="alert">{error}</p>}
      </form>
    </main>
  );
}

export function Dashboard({ api }: { api: Api }) {
  const [me, setMe] = useState<Me | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [storeId, setStoreId] = useState<number | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [top, setTop] = useState<{ id: number; name: string; value: number }[]>([]);
  const [question, setQuestion] = useState(""); const [answer, setAnswer] = useState(""); const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.q<{ me: Me; stores: Store[]; topStores: typeof top }>("{ me { user role storeId districtId } stores { id name city districtId } topStores(metric: revenue, days: 30, limit: 10) { id name value } }")
      .then((d) => { setMe(d.me); setStores(d.stores); setTop(d.topStores); setStoreId(d.stores[0]?.id ?? null); })
      .catch((e) => setError(e.message));
  }, [api]);

  useEffect(() => {
    if (storeId == null) return;
    let live = true;
    api.q<{ storeSummary: Summary; partners: Partner[] }>(
      `query($id:Int!){ storeSummary(storeId:$id, from:"2026-11-01", to:"2026-11-30"){ revenue transactions mobileShare waste salesPerLaborHour daily{ day revenue } } partners(storeId:$id){ id role name } }`, { id: storeId })
      .then((d) => { if (live) { setSummary(d.storeSummary); setPartners(d.partners); } })
      .catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [api, storeId]);

  async function ask(e: FormEvent) {
    e.preventDefault(); if (!question.trim()) return;
    setAsking(true);
    try { setAnswer((await api.q<{ ask: { message: string } }>("query($q:String!){ ask(question:$q){ ok message } }", { q: question })).ask.message); }
    catch (err) { setAnswer((err as Error).message); } finally { setAsking(false); }
  }

  if (error) return <p role="alert">{error}</p>;
  if (!me) return <p role="status">Loading…</p>;
  return (
    <>
      <header><h1>PartnerHub</h1><p>{ROLE[me.role]} · {me.user}</p></header>
      <main>
        {stores.length > 1 && (
          <p><label htmlFor="store">Store</label>{" "}
            <select id="store" value={storeId ?? ""} onChange={(e) => setStoreId(Number(e.target.value))}>
              {stores.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.city})</option>)}
            </select></p>
        )}
        {summary && (
          <section aria-labelledby="nov"><h2 id="nov">November 2026</h2>
            <div className="stats">
              <StatCard label="Revenue" value={money(summary.revenue)} />
              <StatCard label="Transactions" value={summary.transactions.toLocaleString("en-US")} />
              <StatCard label="Mobile order share" value={`${(summary.mobileShare * 100).toFixed(1)}%`} />
              <StatCard label="Sales per labor hour" value={money(summary.salesPerLaborHour)} />
            </div>
            <BarChart title="Daily revenue, November" bars={summary.daily.map((d) => ({ label: d.day, value: d.revenue }))} format={money} />
          </section>
        )}
        <section aria-labelledby="top"><h2 id="top">Top stores, last 30 days</h2>
          <DataTable caption="Revenue by store" rowKey={(r) => r.id} rows={top}
            columns={[{ key: "name", header: "Store" }, { key: "value", header: "Revenue", numeric: true, format: (v) => money(Number(v)) }]} />
        </section>
        <section aria-labelledby="team"><h2 id="team">Partners</h2>
          {me.role === "analyst" && <p>Names are hidden for analysts.</p>}
          <DataTable caption="Store partners" rowKey={(r) => r.id} rows={partners} columns={[{ key: "id", header: "ID", numeric: true }, { key: "name", header: "Name" }, { key: "role", header: "Role" }]} />
        </section>
        <section aria-labelledby="ask-h"><h2 id="ask-h">Ask your data</h2>
          <form onSubmit={ask}>
            <label htmlFor="q">Question</label>{" "}
            <input id="q" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} />{" "}
            <Button type="submit" busy={asking}>Ask</Button>
          </form>
          <p role="status" aria-live="polite">{answer}</p>
        </section>
      </main>
    </>
  );
}

export function App() {
  const [api, setApi] = useState<Api | null>(null);
  return api ? <Dashboard api={api} /> : <Login onDone={setApi} />;
}
