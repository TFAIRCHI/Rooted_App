import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import axe from "axe-core";

const baseURL = process.argv[2] ?? "http://127.0.0.1:3017";
const evidence = new URL("./evidence/", import.meta.url);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const results = {};
const errors = [];
const views = { desktop: [1440, 1000], tablet: [820, 1180], mobile: [390, 844] };
const names = ["Connection", "Biblical Understanding", "Spiritual Transformation", "Practical Application", "Accessible Discipleship"];
const scene = (page, view) => page.locator(`[data-living-view=${view}][data-living-ready] canvas`);
const tab = (page, name) => page.getByRole("tab", { name, exact: true });

async function observe(page) {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() !== "error") return;
    const url = message.location().url;
    if (url.endsWith("/api/v1/auth/session") && message.text().includes("401")) return;
    errors.push(`${url} ${message.text()}`.trim());
  });
  return page;
}

async function overflow(page) {
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Horizontal overflow");
}

async function axeCheck(page) {
  await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(async () =>
    (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations
      .map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })),
  );
  assert.deepEqual(violations, []);
}

async function scrollToRoots(page) {
  await page.locator(".living-root-stage").evaluate(element => {
    window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - innerHeight * .44, behavior: "instant" });
  });
}

async function measure(page) {
  return page.evaluate(() => ({
    htmlBytes: performance.getEntriesByType("navigation")[0].encodedBodySize,
    domContentLoadedMs: Math.round(performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd),
    scripts: Object.fromEntries(performance.getEntriesByType("resource")
      .filter(item => item.name.endsWith(".js")).map(item => [new URL(item.name).pathname, item.encodedBodySize])),
  }));
}

function save(page, name) {
  return page.screenshot({ path: fileURLToPath(new URL(`${name}.jpg`, evidence)), type: "jpeg", quality: 88 });
}

try {
  const reduced = await observe(await browser.newPage({ baseURL, viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" }));
  const response = await reduced.goto("/", { waitUntil: "networkidle" });
  const html = await response.text();
  assert.match(html, /Grow your church/);
  assert.match(html, /Greater accessibility for prospective and existing members/);
  assert.match(html, /name="robots" content="index, follow"/);
  assert.match(html, /rel="canonical" href="https:\/\/rooted-together\.com"/);
  assert.equal(await reduced.locator("canvas").count(), 0);
  const stillMeasure = await measure(reduced);
  await tab(reduced, names[4]).click();
  assert(await reduced.getByRole("tabpanel", { name: names[4] }).isVisible());
  assert.equal(await reduced.locator(".living-root-stage img").getAttribute("src"), "/living-home/roots-5.webp");
  await reduced.close();

  for (const [device, [width, height]] of Object.entries(views)) {
    const page = await observe(await browser.newPage({
      baseURL, viewport: { width, height },
      ...(device === "mobile" ? { isMobile: true, hasTouch: true, deviceScaleFactor: 1.25 } : {}),
    }));
    await page.addInitScript(() => {
      window.draws = 0;
      window.webglContexts = new WeakSet();
      window.webglContextCount = 0;
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...options) {
        const context = getContext.call(this, type, ...options);
        if (type === "webgl2" && context && !window.webglContexts.has(context)) {
          window.webglContexts.add(context);
          window.webglContextCount++;
        }
        return context;
      };
      const drawElements = WebGL2RenderingContext.prototype.drawElements;
      WebGL2RenderingContext.prototype.drawElements = function (...args) {
        window.draws++;
        return drawElements.apply(this, args);
      };
    });
    await page.goto("/", { waitUntil: "networkidle" });
    await scene(page, "tree").waitFor({ timeout: 15000 });
    await overflow(page);
    await save(page, `${device}-hero`);
    assert(await page.getByRole("link", { name: "Get started with your church" }).isVisible());
    assert.equal(await page.getByRole("link", { name: "Explore the platform" }).getAttribute("href"), "/how-it-works");
    assert.equal(await page.getByRole("link", { name: "Find your church" }).getAttribute("href"), "/find-church");
    if (device === "desktop") {
      const live = await measure(page);
      const sum = numbers => numbers.reduce((total, value) => total + value, 0);
      results.transfer = {
        htmlBytes: live.htmlBytes, liveDomContentLoadedMs: live.domContentLoadedMs,
        initialScriptBytes: sum(Object.values(stillMeasure.scripts)),
        deferredScriptBytes: sum(Object.entries(live.scripts).filter(([key]) => !(key in stillMeasure.scripts)).map(([, bytes]) => bytes)),
      };
      assert(results.transfer.deferredScriptBytes > 0 && results.transfer.deferredScriptBytes <= 300_000);
    }

    await scrollToRoots(page);
    await scene(page, "roots").waitFor({ timeout: 15000 });
    assert.equal(await page.locator("canvas").count(), 1);
    assert.equal(await page.evaluate(() => window.webglContextCount), 1);
    for (const name of names) {
      const control = tab(page, name);
      if (device === "mobile") await control.tap();
      else await control.click();
      assert.equal(await control.getAttribute("aria-selected"), "true");
      assert(await page.getByRole("tabpanel", { name }).isVisible());
    }
    await tab(page, names[2]).click();
    assert.equal(await page.getByRole("link", { name: /Explore the Power of Four research/ }).getAttribute("href"), "/power-of-four#research-source");
    if (device === "desktop") {
      await tab(page, names[2]).focus();
      for (const [key, expected] of [["Home", names[0]], ["ArrowLeft", names[4]], ["ArrowRight", names[0]], ["End", names[4]]]) {
        await page.keyboard.press(key);
        assert(await tab(page, expected).evaluate(el => el === document.activeElement && el.getAttribute("aria-selected") === "true"));
      }
      await scrollToRoots(page);
      for (const index of [2, 0, 4, 1, 3]) {
        const bounds = await page.locator(`[data-root-tip="${index}"]`).boundingBox();
        await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        assert.equal(await tab(page, names[index]).getAttribute("aria-selected"), "true");
      }
      await tab(page, names[2]).click();
    }
    await overflow(page);
    assert(await page.locator(".skip-link").evaluate(el => el.getBoundingClientRect().bottom <= 0));
    await page.locator("#five-pillars").screenshot({
      path: fileURLToPath(new URL(`${device}-pillars.jpg`, evidence)),
      type: "jpeg", quality: 88,
      style: ".marketing-site .site-header { position: static !important; } .skip-link { visibility: hidden !important; }",
    });
    if (device !== "tablet") await axeCheck(page);
    results[device] = { viewport: [width, height], oneContext: true, allPillars: true, overflow: false };

    if (device === "desktop") {
      await page.evaluate(() => {
        document.body.style.paddingBottom = "1500px";
        window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
      });
      await page.waitForTimeout(220);
      const draws = await page.evaluate(() => window.draws);
      await page.waitForTimeout(250);
      assert(draws > 0 && await page.evaluate(() => window.draws) === draws, "Rendering must pause offscreen");
      await scrollToRoots(page);
      await scene(page, "roots").evaluate(el => el.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
      await page.locator("canvas").waitFor({ state: "detached" });
      await tab(page, names[1]).click();
      assert(await page.getByRole("tabpanel", { name: names[1] }).isVisible());
    }
    if (device === "mobile") {
      const menu = page.getByRole("button", { name: "Menu: Home" });
      await menu.click();
      assert(await page.getByRole("link", { name: "Team sign in" }).isVisible());
      await menu.press("Escape");
      assert.equal(await menu.getAttribute("aria-expanded"), "false");
      await page.setViewportSize({ width: 320, height: 740 });
      await overflow(page);
    }
    await page.close();
  }

  for (const mode of ["blocked-webgl", "low-memory", "no-js"]) {
    const page = await observe(await browser.newPage({ baseURL, javaScriptEnabled: mode !== "no-js" }));
    if (mode === "blocked-webgl") await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...options) {
        return type === "webgl2" ? null : getContext.call(this, type, ...options);
      };
    });
    if (mode === "low-memory") await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, "deviceMemory", { get: () => 1 });
    });
    await page.goto("/", { waitUntil: "networkidle" });
    assert.equal(await page.locator("canvas").count(), 0);
    assert(await page.locator(".living-tree img").evaluate(el => el.complete && el.naturalWidth > 0));
    if (mode === "no-js") {
      assert.equal(await page.locator(".pillar-panel:visible").count(), 5);
    } else {
      await tab(page, names[3]).click();
      assert(await page.getByRole("tabpanel", { name: names[3] }).isVisible());
    }
    await page.close();
  }

  const navigation = await observe(await browser.newPage({ baseURL, reducedMotion: "reduce" }));
  results.routes = {};
  for (const route of ["/", "/why-rooted", "/how-it-works", "/ai-co-writer", "/power-of-four", "/questions", "/get-started", "/sign-in", "/find-church"]) {
    const result = await navigation.goto(route);
    assert.equal(result.status(), 200);
    assert(await navigation.getByRole("heading", { level: 1 }).isVisible());
    results.routes[route] = result.status();
  }
  await navigation.goto("/why-rooted");
  await navigation.getByRole("link", { name: "Explore the Five Pillars" }).click();
  await navigation.waitForURL("**/#five-pillars");
  assert(await navigation.getByRole("heading", { name: /A stronger church begins/ }).isVisible());
  await navigation.getByRole("link", { name: "Find your church" }).click();
  await navigation.waitForURL("**/find-church");
  await navigation.getByLabel("Church link or slug").fill("/c/grace");
  await navigation.getByRole("button", { name: /Open church link/ }).click();
  await navigation.waitForURL("**/c/grace");
  assert(await navigation.getByRole("heading", { name: "Make room for what matters." }).isVisible());
  await navigation.goto("/");
  const optionsResponse = navigation.waitForResponse(response => response.url().endsWith("/api/v1/auth/options"));
  await navigation.getByRole("link", { name: "Team sign in" }).click();
  await navigation.waitForURL("**/sign-in");
  await navigation.waitForLoadState("networkidle");
  assert.equal((await optionsResponse).status(), 200);
  assert(await navigation.getByLabel("Email address").isVisible());
  await navigation.close();

  assert.deepEqual(errors, []);
  results.checks = ["SSR and canonical metadata", "Keyboard and pointer", "Touch", "320px overflow", "Axe desktop and mobile", "Reduced motion", "Blocked and lost WebGL", "Low memory", "No JavaScript", "Offscreen pause", "Sign-in options and seeded church discovery", "Console errors"];
  await writeFile(new URL("validation.json", evidence), JSON.stringify(results, null, 2) + "\n");
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
