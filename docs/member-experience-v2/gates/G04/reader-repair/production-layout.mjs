import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origin = "https://rooted-together.com";
const path = "/c/victory-bc/studies/d5e1df8c-da19-4402-93e3-d385753bdc5c";
const browser = await chromium.launch({ channel: "chrome" });
const results = [];
let mediaRequests = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const media = request.resourceType() === "media" || url.pathname.endsWith("/audio");
    if (media) mediaRequests++;
    if (media || url.origin !== origin || request.method() !== "GET") await route.abort();
    else await route.continue();
  });
  const response = await page.goto(origin + path, { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200);
  await page.locator(".study-passage > summary").first().click();
  await page.getByText("Related Scripture (1)", { exact: true }).click();
  await page.locator(".study-passage > summary").filter({ hasText: "John 15:11" }).click();
  assert.match(await page.locator(".study-related-passages blockquote").innerText(), /that my joy might remain in you/);
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo(0, 0));
    const geometry = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const toolbar = box(".study-reader-toolbar");
      const panel = box(".study-reference-panel");
      const article = box(".study-article");
      return { panelBelowAudio: panel.top >= toolbar.bottom, panelRightOfArticle: panel.left >= article.right, singleColumn: Math.abs(panel.left - article.left) < 1 && article.top >= panel.bottom, overflow: document.documentElement.scrollWidth - innerWidth };
    });
    assert.ok(geometry.panelBelowAudio && geometry.overflow <= 1);
    assert.ok(width === 1440 ? geometry.panelRightOfArticle : geometry.singleColumn);
    results.push({ width, height, ...geometry });
  }
  assert.equal(mediaRequests, 0);
} finally {
  await browser.close();
}
const report = { status: "PASS", checkedAtUtc: new Date().toISOString(), path, results, mediaRequests };
await writeFile(new URL("production-layout.json", import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
