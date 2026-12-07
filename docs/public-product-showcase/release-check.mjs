import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { perspectives, screenUrl } from "../../frontend/components/public/platform-tour/workflows.ts";

const origin = new URL(process.argv[2] ?? "https://rooted-together.com");
const live = origin.hostname === "rooted-together.com";
const paths = [
  "/", "/why-rooted", "/how-it-works", "/ai-co-writer", "/power-of-four", "/questions",
  "/get-started", "/sign-in", "/find-church", "/sample-study", "/robots.txt", "/sitemap.xml",
  "/living-home/tree.webp", "/living-home/tree-small.webp",
  ...Array.from({ length: 5 }, (_, i) => `/living-home/roots-${i + 1}.webp`),
  ...perspectives.flatMap(({ steps }) => steps.flatMap(step => [screenUrl(step), ...(step.compact ? [screenUrl(step, true)] : [])])),
];
if (live) paths.push("/c/victory-bc", "/c/victory-bc/studies/d5e1df8c-da19-4402-93e3-d385753bdc5c");

const status = {};
await Promise.all(paths.map(async path => {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(20_000) });
  assert.equal(response.status, 200, path);
  status[path] = response.status;
  if (path.endsWith(".webp")) assert.match(response.headers.get("content-type"), /image\/webp/);
  if (live && path.startsWith("/c/victory-bc/studies/")) {
    assert.match(await response.text(), /study-page-enhanced/);
  } else {
    await response.body?.cancel();
  }
}));

if (live) {
  const options = await fetch(new URL("/api/v1/auth/options", origin), { signal: AbortSignal.timeout(20_000) });
  assert.equal(options.status, 200);
  assert.deepEqual(await options.json(), { localIssuer: false, demoLogin: false, accessBasedLogin: true });
  const session = await fetch(new URL("/api/v1/auth/session", origin), { signal: AbortSignal.timeout(20_000) });
  assert.equal(session.status, 401);
  status["/api/v1/auth/options"] = options.status;
  status["/api/v1/auth/session"] = session.status;
  await session.body?.cancel();
}

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
const api = [];
function observe(page) {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/")) api.push(request.method()); });
}

try {
  const desktop = await browser.newPage({ baseURL: origin.href, viewport: { width: 1440, height: 1000 } });
  observe(desktop);
  await desktop.goto("/");
  await expect(desktop.locator("[data-living-view=tree][data-living-ready] canvas")).toBeVisible();
  assert.equal(await desktop.locator("[data-living-view=roots]").count(), 0);
  const labels = await desktop.getByRole("navigation", { name: "Main navigation" }).locator("a").allTextContents();
  assert.deepEqual(labels, ["Home", "Why Rooted", "How it works", "AI Co-writer", "The Power of 4", "Questions", "Team sign in", "Get started"]);
  await expect(desktop.getByRole("link", { name: "Find your church", exact: true })).toHaveAttribute("href", "/find-church");
  await desktop.getByRole("link", { name: /Explore the Five Pillars/ }).click();
  await expect(desktop.locator("link[rel=canonical]")).toHaveAttribute("href", "https://rooted-together.com/why-rooted");
  await expect(desktop.locator("[data-living-view=roots][data-living-ready] canvas")).toBeVisible();
  for (const tab of await desktop.getByRole("tab").all()) {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(desktop.getByRole("tabpanel")).toBeVisible();
  }
  await desktop.getByRole("tab", { name: "Spiritual Transformation" }).click();
  await expect(desktop.getByRole("link", { name: /Power of Four research/ })).toHaveAttribute("href", "/power-of-four#research-source");
  await desktop.getByRole("link", { name: "Explore the platform" }).click();
  await expect(desktop.locator("link[rel=canonical]")).toHaveAttribute("href", "https://rooted-together.com/how-it-works");
  await expect(desktop.locator("[data-device=laptop][data-device-ready] canvas")).toBeVisible();
  for (const perspective of perspectives) {
    await desktop.getByRole("tab", { name: perspective.label }).click();
    for (const step of perspective.steps) {
      const control = desktop.getByRole("button", { name: step.label, exact: true });
      await control.click();
      await expect(control).toHaveAttribute("aria-pressed", "true");
      await expect(desktop.locator(".tour-screen img")).toHaveAttribute("src", screenUrl(step));
      await expect.poll(() => desktop.locator(".tour-screen img").evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    }
  }
  await desktop.getByRole("button", { name: "See it in Member Experience" }).click();
  await expect(desktop.getByRole("tab", { name: "Member Experience" })).toBeFocused();
  await desktop.close();

  const mobile = await browser.newPage({ baseURL: origin.href, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  observe(mobile);
  await mobile.goto("/why-rooted");
  await mobile.getByRole("tab", { name: "Accessible Discipleship" }).tap();
  await expect(mobile.locator(".living-root-stage img")).toHaveAttribute("src", "/living-home/roots-5.webp");
  await expect(mobile.locator("main canvas")).toHaveCount(0);
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.goto("/how-it-works");
  await mobile.getByRole("tab", { name: "Ministry Automation" }).tap();
  await mobile.locator(".tour-plate").scrollIntoViewIfNeeded();
  await expect.poll(() => mobile.locator(".tour-screen img").evaluate(img => img.complete && img.currentSrc)).toMatch(/publishing-calendar-compact\.webp$/);
  await expect(mobile.locator("main canvas")).toHaveCount(0);
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.close();

  assert.deepEqual(api, []);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({
    origin: origin.origin, httpChecks: Object.keys(status).length, navigation: labels, pillars: 5,
    perspectives: perspectives.length, steps: perspectives.reduce((total, { steps }) => total + steps.length, 0),
    reducedMotion: true, compactCapture: true, marketingApiRequests: api.length, consoleErrors: errors,
    ...(live ? { signedOutStatus: status["/api/v1/auth/session"], pilotReaderStatus: 200 } : {}),
  }, null, 2));
} finally {
  await browser.close();
}
