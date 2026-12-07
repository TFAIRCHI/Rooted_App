import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";
import sharp from "sharp";
import { resolveKjv } from "../../backend/src/integrations/kjv.ts";

// Run against the released source baseline on its disposable e2e-stack.
const baseURL = "http://127.0.0.1:3002";
const church = "10000000-0000-4000-8000-000000000001";
const prefix = `/api/v1/churches/${church}`;
const output = new URL("../../frontend/public/product-showcase/", import.meta.url);
const reference = "Luke 15:20-22";
const authOptions = await (await fetch(baseURL + "/api/v1/auth/options")).json();
assert.equal(authOptions.localIssuer, true, "Capture requires the local fixture issuer");
assert.equal(authOptions.demoLogin, true, "Capture requires synthetic fixture logins");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe" });

async function session(role, viewport = { width: 1200, height: 900 }) {
  const page = await browser.newPage({ baseURL, viewport });
  page.setDefaultTimeout(25_000);
  if (role) {
    await page.goto(`/api/v1/auth/login?persona=${role}`);
    await page.waitForURL(url => !url.pathname.startsWith("/api/"));
  }
  return page;
}

async function capture(page, name, area = page, clip) {
  await expect(page.locator(".loading-screen")).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: "nextjs-portal { display: none }" });
  const png = await area.screenshot({ animations: "disabled", ...(clip ? { clip } : {}) });
  await sharp(png).webp({ quality: 88 }).toFile(fileURLToPath(new URL(`${name}.webp`, output)));
  console.log(name);
}

async function compact(page, name, area) {
  const previous = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 760 });
  try {
    await capture(page, `${name}-compact`, area);
  } finally {
    await page.setViewportSize(previous);
  }
}

async function post(page, path, data, etag) {
  const authenticated = await (await page.request.get("/api/v1/auth/session")).json();
  const response = await page.request.post(prefix + path, {
    headers: { "x-csrf-token": authenticated.csrfToken, "idempotency-key": randomUUID(), ...(etag ? { "if-match": etag } : {}) },
    data,
  });
  assert(response.ok(), await response.text());
  return response.json();
}

async function leadership() {
  const page = await session("admin");
  await page.goto(`/people?church=${church}`);
  await expect(page.getByRole("tab", { name: /Groups & ministries/ })).toBeVisible();
  const groupCard = (name) => page.locator(".group-grid .card").filter({ has: page.getByRole("heading", { name, exact: true }) });
  for (const [name, ministry] of [["Young Adults", "Small Groups"], ["Wednesday Bible Study", "Small Groups"], ["Welcome Team", "Hospitality"]]) {
    const group = groupCard(name);
    if (await group.count()) continue;
    await page.getByRole("button", { name: "＋ Create group" }).click();
    await page.getByLabel("Group name").fill(name);
    await page.getByLabel("Ministry", { exact: true }).fill(ministry);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(group).toBeVisible();
  }
  const card = groupCard("Young Adults");
  await card.getByRole("button", { name: /View group/ }).click();
  await page.getByRole("button", { name: "Members & leaders", exact: true }).click();
  const leader = page.locator(".card-top").filter({ hasText: "Group leader" });
  if (!(await leader.count())) {
    await page.getByRole("combobox", { name: "Add person" }).selectOption({ index: 1 });
    await page.getByRole("checkbox", { name: /Group leader/ }).check();
    await page.getByRole("button", { name: "Save membership" }).click();
  }
  await expect(page.getByText("1 members · 0 assigned studies")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Members & leaders", exact: true })).toBeVisible();
  await expect(leader).toBeVisible();
  await capture(page, "leadership-members", page, { x: 0, y: 0, width: 1200, height: 835 });
  await compact(page, "leadership-members", page.locator(".card").filter({ has: page.getByRole("heading", { name: "Members & leaders", exact: true }) }));
  await page.getByRole("button", { name: /All groups/ }).click();
  await expect(card).toContainText("1 members");
  await capture(page, "leadership-groups", page, { x: 0, y: 0, width: 1200, height: 835 });
  await compact(page, "leadership-groups", card);
  await page.close();
  const ministryLead = await session("anna.contributor");
  await ministryLead.goto(`/people?church=${church}`);
  await expect(ministryLead.getByText("Your leadership scope")).toBeVisible();
  await expect(ministryLead.getByRole("heading", { name: "Young Adults" })).toBeVisible();
  await expect(ministryLead.getByRole("heading", { name: "Welcome Team" })).toHaveCount(0);
  await ministryLead.close();
}

async function cowriter() {
  const page = await session("contributor");
  await page.goto(`/studies?church=${church}`);
  const dialog = page.getByRole("dialog", { name: "Study Co-Writer" });
  await page.getByRole("button", { name: "Open Study Co-Writer" }).click();
  await page.getByRole("button", { name: "Expand planning panel" }).click();
  const box = dialog.getByRole("textbox", { name: "Message the Study Co-Writer" });
  const send = async (message) => {
    await box.fill(message);
    const button = dialog.getByRole("button", { name: "Send planning message", exact: true });
    await expect(button).toBeEnabled();
    const response = page.waitForResponse(value => /\/study-workflows\/(?:chat|[^/]+\/discuss)$/.test(value.url()) && value.request().method() === "POST");
    await button.click();
    const result = await response;
    assert(result.ok(), await result.text());
    return result.json();
  };
  await send("Help me plan next week’s studies one day at a time.");
  await expect(dialog.getByRole("log")).toContainText("Who is the audience");
  const notes = "Adults with varied Bible knowledge. Explain simply. John 6:68. Trust in Jesus can coexist with honest questions. Take a faithful next step.";
  await box.fill(notes);
  await capture(page, "cowriter-notes", dialog);
  await compact(page, "cowriter-notes", dialog);
  const run = await send(notes);
  await send("Okay sounds great. Create these now.");
  await expect(dialog.getByRole("heading", { name: "Have I understood your request?" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Confirm plan & create draft" })).toBeDisabled();
  await dialog.getByRole("checkbox", { name: /I reviewed these notes/ }).check();
  await capture(page, "cowriter-review", dialog);
  await compact(page, "cowriter-review", dialog);
  await dialog.getByRole("button", { name: "Confirm plan & create draft" }).click();
  await expect.poll(async () => {
    const result = await (await page.request.get(prefix + "/study-workflows/" + run.id)).json();
    return result.mapping?.length;
  }, { timeout: 30_000 }).toBe(1);
  const saved = await (await page.request.get(prefix + "/study-workflows/" + run.id)).json();
  const draft = await (await page.request.get(prefix + "/content/" + saved.mapping[0].contentId)).json();
  assert.equal(draft.status, "draft");
  assert.equal(draft.livePublicationId, null);
  await expect(dialog.getByRole("region", { name: "Proposed study day" })).toContainText("Day 2");
  await capture(page, "cowriter-draft", dialog);
  await compact(page, "cowriter-draft", dialog);
  await page.close();
}

async function publishingAndReading() {
  const author = await session("contributor");
  const admin = await session("admin");
  const clock = async (now) => {
    const response = await admin.request.post("/api/v1/__test/clock", {
      headers: { "x-test-clock-token": process.env.GATHER_E2E_CLOCK_TOKEN ?? "gather-browser-clock-local-fixture-only-111" },
      data: { now },
    });
    assert(response.ok(), await response.text());
    assert.equal((await response.json()).providerCalls, "disabled");
  };
  const date = "2034-04-10";
  const month = date.slice(0, 7);
  const timeZone = "America/New_York";
  await clock(new Date().toISOString());
  const series = await post(admin, "/series", { title: "The Father’s welcome", weekAnchor: date, timeZone, sermonIds: [] });
  const slot = await post(admin, `/series/${series.id}/slots`, { localDate: date, localTime: "08:00", timeZone, assigneeIds: ["contributor"] });
  const plan = await (await author.request.get(prefix + "/plans/" + slot.planId)).json();
  let content = await post(author, `/plans/${plan.id}/content`, { mode: "manual" }, plan.etag);
  const title = "The welcome of the Father";
  const reflection = "Where have you seen the Father’s welcome in your own life?";
  const passage = resolveKjv(reference);
  assert(passage);
  content = await post(author, `/content/${content.id}/revisions`, {
    baseRevisionId: content.headRevisionId,
    payload: { schemaVersion: 1, title, body: "In Jesus’ parable, the father sees his returning son from a long way off and runs to meet him. Before the son can finish his apology, the father welcomes him home. Take a moment to consider how the Father’s compassion changes the way we return to him.", reflection, discussionQuestion: "What surprises you about the father’s response?", application: "Make time to offer a specific word of welcome to someone this week.", references: [reference], scriptureReading: { ...passage, featuredVerse: 20 }, outboundPreview: "Consider the compassion of the Father in Luke 15." },
  }, content.etag);
  content = await post(author, `/content/${content.id}/submit`, { revisionId: content.headRevisionId, approverId: "admin", note: "Reviewed example for the public product tour." }, content.etag);
  content = await post(admin, `/content/${content.id}/decisions`, { revisionId: content.headRevisionId, expectedHash: content.head.hash, decision: "approve", reason: "Reviewed the Scripture reference and pastoral direction." }, content.etag);
  assert.equal(content.status, "approved");
  await post(admin, "/public-access", { action: "enable_read", evidence: "Disposable fictional church reviewed for the read-only public product tour." });
  await admin.goto(`/calendar?church=${church}&month=${month}`);
  await admin.getByRole("button", { name: new RegExp(title) }).click();
  await expect(admin.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await capture(admin, "publishing-calendar", admin, { x: 0, y: 0, width: 1200, height: 735 });
  await compact(admin, "publishing-calendar", admin.getByRole("complementary", { name: "Selected delivery" }));
  await admin.getByRole("link", { name: "Manage delivery" }).click();
  const panel = admin.locator(".publish-study-card");
  await expect(panel.getByRole("heading", { name: "Share with your church." })).toBeVisible();
  await capture(admin, "publishing-approved", panel);
  await compact(admin, "publishing-approved", panel);
  await panel.getByRole("button", { name: new RegExp(`^Schedule ${date}`) }).click();
  await expect(panel.getByText(`Delivery scheduled for ${date}`, { exact: false })).toBeVisible();
  await capture(admin, "publishing-scheduled", panel);
  await compact(admin, "publishing-scheduled", panel);
  await clock("2034-04-10T12:00:30Z");
  content = await (await admin.request.get(prefix + "/content/" + content.id)).json();
  assert.equal(content.status, "published");
  assert(content.livePublicationId);
  await reading(content.livePublicationId);
  await Promise.all([author.close(), admin.close()]);
}

async function reading(publicationId) {
  const title = "The welcome of the Father";
  const reflection = "Where have you seen the Father’s welcome in your own life?";
  const member = await session("member", { width: 390, height: 700 });
  await member.goto("/c/grace");
  const featured = member.getByRole("link", { name: "Begin this study" });
  if (publicationId) await expect(featured).toHaveAttribute("href", new RegExp(publicationId));
  await expect(member.locator(".loading-screen")).toBeHidden();
  await member.locator(".featured-section").evaluate(node => node.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect(featured).toBeInViewport();
  await capture(member, "member-library");
  await featured.click();
  await member.waitForURL(/\/studies\//);
  await expect(member.getByRole("heading", { name: title, exact: true })).toBeVisible();
  const scripture = member.locator("#scripture");
  await expect(scripture).toContainText(reference);
  await expect(scripture).toContainText("his father saw him");
  await scripture.evaluate(node => node.scrollIntoView({ block: "start", behavior: "instant" }));
  await capture(member, "member-study");
  await expect(member.getByText(reflection, { exact: true })).toBeVisible();
  await member.locator("#reflection").evaluate(node => node.scrollIntoView({ block: "start", behavior: "instant" }));
  await capture(member, "member-reflect");
  await member.close();
}

try {
  const tasks = { leadership, cowriter, publishing: publishingAndReading, reading: () => reading() };
  const selected = process.argv.slice(2);
  const errors = [];
  for (const name of selected.length ? selected : ["leadership", "cowriter", "publishing"]) {
    try { await tasks[name](); } catch (error) { errors.push(error); }
  }
  if (errors.length) throw new AggregateError(errors, "Product capture failed");
} finally {
  await browser.close();
}
