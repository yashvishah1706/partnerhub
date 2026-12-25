import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dashboard } from "../src/App";
import type { Api } from "../src/api";
afterEach(cleanup);

const base = { me: { user: "analyst1", role: "analyst", storeId: null, districtId: null },
  stores: [{ id: 1, name: "Store 1", city: "Seattle", districtId: 1 }, { id: 2, name: "Store 2", city: "Tacoma", districtId: 2 }],
  topStores: [{ id: 2, name: "Store 2", value: 900 }, { id: 1, name: "Store 1", value: 500 }] };
const detail = (id: number) => ({ storeSummary: { revenue: id * 1000, transactions: 10, mobileShare: 0.3, waste: 5, salesPerLaborHour: 50, daily: [{ day: "2026-11-01", revenue: id * 1000 }] },
  partners: [{ id: 9, role: "barista", name: null }] });

function fakeApi(delays: Record<number, number> = {}) {
  const q = vi.fn(async (query: string, v: { id?: number; q?: string } = {}) => {
    if (query.includes("ask(")) return { ask: { ok: true, message: `answer to ${v.q}` } };
    if (query.includes("storeSummary")) { await new Promise((r) => setTimeout(r, delays[v.id!] ?? 0)); return detail(v.id!); }
    return base;
  });
  return { q } as unknown as Api & { q: typeof q };
}

describe("dashboard", () => {
  it("shows the first store's numbers and the analyst note", async () => {
    render(<Dashboard api={fakeApi()} />);
    expect(await screen.findByRole("region", { name: "Revenue: $1,000" })).toBeTruthy();
    expect(screen.getByText("Names are hidden for analysts.")).toBeTruthy();
  });
  it("a slow earlier store never overwrites the store picked last", async () => {
    render(<Dashboard api={fakeApi({ 1: 300, 2: 0 })} />);
    const select = await screen.findByLabelText("Store");
    await userEvent.selectOptions(select, "2");
    await waitFor(() => expect(screen.getByRole("region", { name: "Revenue: $2,000" })).toBeTruthy());
    await new Promise((r) => setTimeout(r, 400));
    expect(screen.queryByRole("region", { name: "Revenue: $1,000" })).toBeNull();
  });
  it("asks a question and reads the answer out", async () => {
    render(<Dashboard api={fakeApi()} />);
    await userEvent.type(await screen.findByLabelText("Question"), "best store?");
    await userEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(await screen.findByText("answer to best store?")).toBeTruthy();
  });
  it("hides the store picker for a single-store manager", async () => {
    const api = fakeApi(); api.q.mockImplementation(async (query: string) => query.includes("storeSummary") ? detail(7)
      : { ...base, me: { ...base.me, role: "store_manager" }, stores: [{ id: 7, name: "Store 7", city: "Seattle", districtId: 7 }] });
    render(<Dashboard api={api} />);
    await screen.findByRole("region", { name: "Revenue: $7,000" });
    expect(screen.queryByLabelText("Store")).toBeNull();
  });
});
