// Real browser check: real API on SQL Server + built web app, three roles, axe accessibility scan.
import puppeteer from "puppeteer-core";
import { AxePuppeteer } from "@axe-core/puppeteer";
const BASE = process.env.WEB ?? "http://localhost:4173";
const users = [["sm_store7", "test-pass-store7"], ["dm_district3", "test-pass-district3"], ["analyst1", "test-pass-analyst1"]];
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let fail = 0;
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) fail++; };
for (const [u, p] of users) {
  const page = await browser.newPage();
  await page.goto(BASE);
  const a0 = await new AxePuppeteer(page).analyze();
  check(a0.violations.length === 0, `${u}: sign-in page axe violations = ${a0.violations.length} ${a0.violations.map((v) => v.id).join(",")}`);
  await page.type("#u", u); await page.type("#p", p); await page.click("button[type=submit]");
  await page.waitForSelector("section[aria-label^='Revenue:']", { timeout: 15000 });
  const text = await page.evaluate(() => document.body.innerText);
  const options = await page.$$eval("#store option", (o) => o.length).catch(() => 0);
  if (u === "sm_store7") check(options === 0 && /Store 7\b/.test(text) && !/Store 8\b/.test(text), `${u}: sees only store 7`);
  if (u === "dm_district3") check(options === 10, `${u}: store picker has 10 stores (${options})`);
  const partnerNames = await page.$$eval("table", (ts) => { const t = ts.find((x) => x.caption?.textContent === "Store partners"); return [...t.querySelectorAll("tbody td:nth-child(2)")].map((c) => c.textContent); });
  if (u === "analyst1") check(partnerNames.length > 0 && partnerNames.every((n) => n === "—"), `${u}: partner names hidden (${partnerNames.length} rows)`);
  else check(partnerNames.every((n) => n.startsWith("Partner ")), `${u}: partner names shown`);
  const a1 = await new AxePuppeteer(page).analyze();
  check(a1.violations.length === 0, `${u}: dashboard axe violations = ${a1.violations.length} ${a1.violations.map((v) => v.id).join(",")}`);
  await page.close();
}
await browser.close();
console.log(fail ? `${fail} browser checks failed` : "all browser checks passed");
process.exit(fail ? 1 : 0);
