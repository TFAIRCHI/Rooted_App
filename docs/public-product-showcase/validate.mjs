import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";
import axe from "axe-core";

const baseURL = process.argv[2] ?? "http://127.0.0.1:3000";
const evidence = new URL("./evidence/", import.meta.url);
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const pillarNames = ["Connection", "Biblical Understanding", "Spiritual Transformation", "Practical Application", "Accessible Discipleship"];
const workflows = [
  ["Church Leadership", "Browse groups", "See members and leaders"],
  ["Member Experience", "Find the latest study", "Open the study", "Read the reflection"],
  ["AI Study Co-Writer", "Share the teaching", "Review the direction", "Find the saved draft"],
  ["Ministry Automation", "Open the calendar", "Schedule an approved study", "Check scheduled delivery"],
];
const screenshots = [];
const errors = [];
const apiRequests = [];
const observations = [];
const expectedSignInResponses = [];

async function open(options = {}) {
  const page = await browser.newPage({ baseURL, ...options });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() !== "error") return;
    if (message.location().url.endsWith("/api/v1/auth/session") && message.text().includes("401 (Unauthorized)") && new URL(page.url()).pathname === "/sign-in") {
      expectedSignInResponses.push(401);
      return;
    }
    errors.push(message.text());
  });
  page.on("request", request => {
    if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push([request.method(), new URL(request.url()).pathname]);
  });
  return page;
}

async function capture(page, file) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({ path: fileURLToPath(new URL(file, evidence)), type: "jpeg", quality: 85, fullPage: true, animations: "disabled" });
  screenshots.push(file);
}

async function fit(page) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `horizontal overflow on ${page.url()}`);
}

async function audit(page) {
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () => (await window.axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
  })).violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]));
  assert.deepEqual(violations, [], `accessibility on ${page.url()}`);
}

async function imageReady(page) {
  await expect.poll(() => page.locator(".tour-screen img").evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
}

async function ready(page, selector) {
  await expect(page.locator(selector)).toHaveCount(1, { timeout: 12_000 });
}

async function measure(page) {
  return page.evaluate(() => performance.getEntriesByType("resource").filter(entry => entry.transferSize && /\.(js|webp)(?:\?|$)/.test(entry.name)).reduce((sizes, entry) => {
    const key = entry.name.includes(".webp") ? "imageBytes" : "scriptBytes";
    sizes[key] += entry.encodedBodySize;
    return sizes;
  }, { imageBytes: 0, scriptBytes: 0 }));
}

try {
  for (const [size, viewport] of Object.entries({
    desktop: { width: 1440, height: 1000 },
    tablet: { width: 820, height: 1180 },
    mobile: { width: 390, height: 844 },
  })) {
    const page = await open({ viewport, hasTouch: size !== "desktop", isMobile: size === "mobile" });
    await page.addInitScript(() => {
      window.drawCalls = 0;
      for (const method of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
        const original = WebGL2RenderingContext.prototype[method];
        WebGL2RenderingContext.prototype[method] = function (...args) {
          window.drawCalls++;
          return original.apply(this, args);
        };
      }
    });
    await page.goto("/why-rooted");
    await ready(page, "[data-living-view=roots][data-living-ready]");
    await fit(page);
    assert.equal(await page.locator("main h1").count(), 1);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", "https://rooted-together.com/why-rooted");
    const bottom = await page.locator(".rooted-next").evaluate(node => node.offsetTop);
    for (const name of pillarNames) {
      const tab = page.getByRole("tab", { name, exact: true });
      await (size === "mobile" ? tab.tap() : tab.click());
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel", { name })).toBeVisible();
      assert.equal(await page.locator(".rooted-next").evaluate(node => node.offsetTop), bottom);
    }
    if (size === "desktop") {
      await page.getByRole("tab", { name: pillarNames.at(-1) }).press("Home");
      await expect(page.getByRole("tab", { name: "Connection" })).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("tabpanel", { name: "Biblical Understanding" })).toBeVisible();
      const root = await page.locator("[data-root-tip='2']").boundingBox();
      await page.mouse.click(root.x + root.width / 2, root.y + root.height / 2);
      await expect(page.getByRole("tab", { name: "Spiritual Transformation" })).toHaveAttribute("aria-selected", "true");
    } else {
      await page.getByRole("tab", { name: "Spiritual Transformation" }).click();
    }
    await expect(page.getByRole("link", { name: /Power of Four research/ })).toHaveAttribute("href", "/power-of-four#research-source");
    await audit(page);
    await capture(page, `why-rooted-${size}-transformation.jpg`);
    if (size === "desktop") {
      await page.getByRole("tab", { name: "Connection" }).click();
      await capture(page, "why-rooted-desktop-connection.jpg");
    }
    const rootsBytes = await measure(page);

    await page.goto("/how-it-works");
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", "https://rooted-together.com/how-it-works");
    await page.locator(".tour-plate").scrollIntoViewIfNeeded();
    if (size === "mobile") {
      await imageReady(page);
      assert.match(await page.locator(".tour-screen img").evaluate(img => img.currentSrc), /leadership-groups-compact\.webp$/);
      await expect(page.locator("main canvas")).toHaveCount(0);
    } else {
      await ready(page, "[data-device=laptop][data-device-ready]");
    }
    const tourBytes = await measure(page);
    assert(tourBytes.scriptBytes < 460 * 1024, "initial and deferred tour scripts exceed the living-site budget");
    assert(tourBytes.imageBytes < 180 * 1024, "tour stage loaded too many captures on entry");
    if (size === "desktop") {
      const tab = page.getByRole("tab", { name: "Church Leadership" });
      await tab.focus();
      await page.keyboard.press("ArrowRight");
      await expect(page.getByRole("tab", { name: "Member Experience" })).toBeFocused();
      await page.keyboard.press("End");
      await expect(page.getByRole("tab", { name: "Ministry Automation" })).toBeFocused();
    }
    for (const [tabName, ...steps] of workflows) {
      const tab = page.getByRole("tab", { name: tabName });
      await (size === "mobile" ? tab.tap() : tab.click());
      const panel = page.getByRole("tabpanel", { name: tabName });
      const id = await panel.getAttribute("data-perspective");
      for (const [index, label] of steps.entries()) {
        const button = panel.getByRole("button", { name: label, exact: true });
        await button.click();
        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(panel.getByRole("link", { name: /View full-size capture/ })).toHaveAttribute("href", /^\/product-showcase\/[a-z-]+\.webp$/);
        await imageReady(page);
        if (size === "mobile" && id !== "member") {
          assert.match(await page.locator(".tour-screen img").evaluate(img => img.currentSrc), /-compact\.webp$/);
        }
        await fit(page);
        assert((await page.locator("main canvas").count()) <= 1);
        if (index === 0) {
          await audit(page);
          await capture(page, `how-it-works-${size}-${id}.jpg`);
        }
        if (size === "desktop" && index === 1) await capture(page, `how-it-works-desktop-${id}-detail.jpg`);
      }
    }
    await page.getByRole("button", { name: "See it in Member Experience" }).click();
    await expect(page.getByRole("tab", { name: "Member Experience" })).toBeFocused();
    await expect(page.getByRole("button", { name: "Find the latest study" })).toHaveAttribute("aria-pressed", "true");
    await page.locator(".tour-plate").scrollIntoViewIfNeeded();
    await imageReady(page);
    await ready(page, "[data-device=phone][data-device-ready]");
    // Let the image and ResizeObserver settle before measuring idle frames.
    await expect.poll(() => page.evaluate(() => new Promise(resolve => {
      const draws = window.drawCalls;
      setTimeout(() => resolve(window.drawCalls - draws), 350);
    })), { message: "device should render on demand" }).toBe(0);
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    observations.push({ size, rootsBytes, tourBytes, stablePillarLayout: true, deviceIdleDraws: 0 });
    await page.close();
  }

  const reduced = await open({ viewport: { width: 320, height: 700 }, reducedMotion: "reduce" });
  for (const route of ["/why-rooted", "/how-it-works"]) {
    await reduced.goto(route);
    await expect(reduced.locator("main canvas")).toHaveCount(0);
    await fit(reduced);
    await audit(reduced);
  }
  await reduced.close();

  const blocked = await open();
  await blocked.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      return type.startsWith("webgl") ? null : getContext.call(this, type, ...options);
    };
  });
  await blocked.goto("/why-rooted");
  await blocked.getByRole("tab", { name: "Accessible Discipleship" }).click();
  await expect(blocked.locator(".living-root-stage img")).toHaveAttribute("src", "/living-home/roots-5.webp");
  await blocked.goto("/how-it-works");
  await blocked.getByRole("tab", { name: "Member Experience" }).click();
  await imageReady(blocked);
  await expect(blocked.locator("main canvas")).toHaveCount(0);
  await blocked.close();

  const lost = await open({ viewport: { width: 1440, height: 1000 } });
  for (const route of ["/why-rooted", "/how-it-works"]) {
    await lost.goto(route);
    await ready(lost, "main canvas");
    await lost.locator("main canvas").evaluate(canvas => canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await expect(lost.locator("main canvas")).toHaveCount(0);
    if (route === "/why-rooted") {
      await lost.getByRole("tab", { name: "Accessible Discipleship" }).click();
      await expect(lost.locator(".living-root-stage img")).toBeVisible();
      await expect(lost.locator(".living-root-stage img")).toHaveAttribute("src", "/living-home/roots-5.webp");
    } else {
      await lost.getByRole("button", { name: "See members and leaders" }).click();
      await imageReady(lost);
    }
  }
  await lost.close();

  const simple = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await simple.goto("/why-rooted");
  assert.equal(await simple.locator(".pillar-panel:visible").count(), 5);
  await simple.goto("/how-it-works");
  assert.equal(await simple.locator(".tour-static article:visible").count(), 4);
  assert.equal(await simple.locator(".tour-static a").count(), 11);
  await simple.close();

  const journey = await open({ viewport: { width: 1440, height: 1000 } });
  await journey.goto("/");
  await ready(journey, "[data-living-view=tree][data-living-ready]");
  assert.equal(await journey.locator("[data-living-view=roots]").count(), 0);
  const nav = journey.getByRole("navigation", { name: "Main navigation" });
  assert.deepEqual(await nav.locator("a").allTextContents(), ["Home", "Why Rooted", "How it works", "AI Co-writer", "The Power of 4", "Questions", "Team sign in", "Get started"]);
  await expect(journey.getByRole("link", { name: "Find your church", exact: true })).toHaveAttribute("href", "/find-church");
  await journey.getByRole("link", { name: /Explore the Five Pillars/ }).click();
  await expect(journey).toHaveURL("/why-rooted");
  await ready(journey, "[data-living-view=roots][data-living-ready]");
  await journey.getByRole("link", { name: "Explore the platform" }).click();
  await expect(journey).toHaveURL("/how-it-works");
  await journey.goto("/#five-pillars");
  await expect(journey).toHaveURL("/why-rooted#five-pillars");
  assert.deepEqual(apiRequests, [], "marketing walkthroughs must be independent of the application API");
  assert.deepEqual(errors, []);
  for (const [route, pattern] of [
    ["/ai-co-writer", /helpful head start/i], ["/power-of-four", /four days in the word/i],
    ["/questions", /real week/i], ["/get-started", /a simple beginning/i],
    ["/sign-in", /room to grow/i], ["/find-church", /a week you/i], ["/sample-study", /remain/i],
  ]) {
    const response = await journey.goto(route);
    assert.equal(response.status(), 200, route);
    await expect(journey.getByRole("heading", { level: 1 })).toContainText(pattern);
  }
  await expect(journey.locator('a[href="/how-it-works#product-tour"]')).toBeVisible();
  assert.equal((await journey.request.get("/api/v1/auth/session")).status(), 401);
  assert.equal((await journey.request.get("/api/v1/auth/options")).status(), 200);
  await journey.close();
  assert.deepEqual(errors, []);

  await writeFile(new URL("validation.json", evidence), JSON.stringify({
    baseURL, observations, screenshots, marketingApiRequests: 0, consoleErrors: errors, expectedSignInResponses,
    checks: ["Five root tabs and desktop root picking", "Four perspectives and all eleven captures", "Same-study publishing handoff", "WCAG 2.2 AA axe scans", "320 px and 390 px layout", "Reduced motion, WebGL blocked and lost, and JavaScript disabled", "Home hero and all preserved public routes", "Production canonical metadata", "No marketing API traffic or idle device draw calls"],
  }, null, 2) + "\n");
  console.log(`Validated ${screenshots.length} screenshots and wrote evidence/validation.json`);
} finally {
  await browser.close();
}
