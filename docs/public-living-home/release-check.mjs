import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = process.argv[2] ?? "https://rooted-together.com";
const production = new URL(origin).hostname === "rooted-together.com";
const routes = [
  "/", "/why-rooted", "/how-it-works", "/ai-co-writer", "/power-of-four",
  "/questions", "/get-started", "/sign-in", "/find-church",
  "/living-home/tree.webp", "/living-home/tree-small.webp", "/living-home/roots-1.webp",
];
const statuses = {};
for (const path of routes) {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, path);
  statuses[path] = response.status;
  if (path === "/") {
    const html = await response.text();
    assert.match(html, /Grow your church/);
    assert.match(html, /Greater accessibility for prospective and existing members/);
    assert.match(html, /name="robots" content="index, follow"/);
    assert.match(html, /rel="canonical" href="https:\/\/rooted-together\.com"/);
  } else {
    if (path.endsWith(".webp")) assert.match(response.headers.get("content-type"), /image\/webp/);
    await response.body?.cancel();
  }
}

if (production) {
  const reader = "/c/victory-bc/studies/d5e1df8c-da19-4402-93e3-d385753bdc5c";
  for (const [path, expected] of [
    ["/api/v1/auth/options", 200], ["/api/v1/auth/session", 401], ["/c/victory-bc", 200], [reader, 200],
  ]) {
    const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, expected, path);
    statuses[path] = response.status;
    if (path === reader) assert.match(await response.text(), /study-page-enhanced/);
    else await response.body?.cancel();
  }
}

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(origin);
  await page.locator("[data-living-view=tree][data-living-ready] canvas").waitFor();
  for (const [name, href] of [
    ["Get started with your church", "/get-started"],
    ["Explore the platform", "/how-it-works"],
    ["Find your church", "/find-church"],
    ["Team sign in", "/sign-in"],
  ]) assert.equal(await page.getByRole("link", { name, exact: true }).filter({ visible: true }).getAttribute("href"), href);

  await page.locator(".living-root-stage").scrollIntoViewIfNeeded();
  await page.locator("[data-living-view=roots][data-living-ready] canvas").waitFor();
  const tabs = page.getByRole("tab");
  assert.equal(await tabs.count(), 5);
  for (const tab of await tabs.all()) {
    await tab.click();
    assert.equal(await tab.getAttribute("aria-selected"), "true");
    assert(await page.getByRole("tabpanel", { name: await tab.innerText().then(text => text.replace(/^\d+\s*/, "")) }).isVisible());
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("canvas").waitFor({ state: "detached" });
  assert(await page.locator(".living-root-stage img").isVisible());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ origin, statuses, webgl: true, allPillars: true, reducedMotion: true, consoleErrors: errors }, null, 2));
} finally {
  await browser.close();
}
