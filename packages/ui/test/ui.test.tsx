import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, within, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Button, StatCard, DataTable, BarChart } from "../src";
afterEach(cleanup);

describe("Button", () => {
  it("is a keyboard-usable button that calls onClick", async () => {
    const f = vi.fn();
    render(<Button onClick={f}>Save</Button>);
    await userEvent.tab(); await userEvent.keyboard("{Enter}");
    expect(f).toHaveBeenCalledOnce();
  });
  it("busy state disables it and marks aria-busy", async () => {
    const f = vi.fn();
    render(<Button busy onClick={f}>Save</Button>);
    const b = screen.getByRole("button");
    expect(b).toHaveProperty("disabled", true);
    expect(b.getAttribute("aria-busy")).toBe("true");
    await userEvent.click(b); expect(f).not.toHaveBeenCalled();
  });
});

describe("StatCard", () => {
  it("names the value for screen readers", () => {
    render(<StatCard label="Revenue" value="$12,000" />);
    expect(screen.getByRole("region", { name: "Revenue: $12,000" })).toBeTruthy();
  });
});

type R = { id: number; name: string; value: number | null };
const rows: R[] = [{ id: 1, name: "B", value: 20 }, { id: 2, name: "A", value: 5 }, { id: 3, name: "C", value: null }];
const cols = [{ key: "name" as const, header: "Store" }, { key: "value" as const, header: "Revenue", numeric: true }];

describe("DataTable", () => {
  const values = () => screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);
  it("has a caption and column headers", () => {
    render(<DataTable caption="Stores" columns={cols} rows={rows} rowKey={(r) => r.id} />);
    expect(screen.getByRole("table", { name: "Stores" })).toBeTruthy();
    expect(screen.getAllByRole("columnheader")).toHaveLength(2);
  });
  it("sorts up then down and reports aria-sort, empty values last", async () => {
    render(<DataTable caption="Stores" columns={cols} rows={rows} rowKey={(r) => r.id} />);
    const h = screen.getByRole("button", { name: "Revenue" });
    await userEvent.click(h);
    expect(values()).toEqual(["A", "B", "C"]);
    expect(h.closest("th")!.getAttribute("aria-sort")).toBe("ascending");
    await userEvent.click(h);
    expect(values()).toEqual(["B", "A", "C"]);
    expect(h.closest("th")!.getAttribute("aria-sort")).toBe("descending");
  });
  it("does not change the caller's array", async () => {
    const copy = [...rows];
    render(<DataTable caption="Stores" columns={cols} rows={rows} rowKey={(r) => r.id} />);
    await userEvent.click(screen.getByRole("button", { name: "Store" }));
    expect(rows).toEqual(copy);
  });
  it("shows a message when empty", () => {
    render(<DataTable caption="Stores" columns={cols} rows={[] as R[]} rowKey={(r) => r.id} />);
    expect(screen.getByText("No rows")).toBeTruthy();
  });
});

describe("BarChart", () => {
  it("draws one bar per value, tallest for the max, with a readable table", () => {
    const { container } = render(<BarChart title="Daily revenue" bars={[{ label: "Mon", value: 10 }, { label: "Tue", value: 40 }]} format={(n) => `$${n}`} />);
    const r = container.querySelectorAll("rect");
    expect(r).toHaveLength(2);
    expect(Number(r[1].getAttribute("height"))).toBeGreaterThan(Number(r[0].getAttribute("height")));
    expect(screen.getByRole("img", { name: "Daily revenue" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "Tue" }).nextSibling!.textContent).toBe("$40");
  });
});
