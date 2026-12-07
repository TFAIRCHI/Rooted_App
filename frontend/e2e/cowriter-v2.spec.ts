import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import sharp from "sharp";

const church = "10000000-0000-4000-8000-000000000001";

async function officeFile(kind: "docx" | "pptx") {
  const archive = new JSZip();
  archive.file("[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>');
  if (kind === "docx") archive.file("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Synthetic discussion outline.</w:t></w:r></w:p></w:body></w:document>');
  else archive.file("ppt/slides/slide1.xml", '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:p><a:r><a:t>Synthetic slide text.</a:t></a:r></a:p></p:sld>');
  return archive.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

async function scannedPdf() {
  const jpeg = await sharp({ create: { width: 60, height: 60, channels: 3, background: "#225f55" } }).jpeg().toBuffer();
  const canvas = "q 60 0 0 60 0 0 cm /Scan Do Q";
  const objects = [
    Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"),
    Buffer.from("<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>"),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 60 60] /Resources << /XObject << /Scan 5 0 R >> >> /Contents 4 0 R >>"),
    Buffer.from(`<< /Length ${canvas.length} >>\nstream\n${canvas}\nendstream`),
    Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width 60 /Height 60 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, Buffer.from("\nendstream")]),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 60 60] /Resources << /XObject << /Scan 5 0 R >> >> /Contents 4 0 R >>"),
  ];
  let result = Buffer.from("%PDF-1.4\n");
  const entries = objects.map((object, index) => {
    const offset = result.length.toString().padStart(10, "0");
    result = Buffer.concat([result, Buffer.from(`${index + 1} 0 obj\n`), object, Buffer.from("\nendobj\n")]);
    return `${offset} 00000 n \n`;
  });
  return Buffer.concat([result, Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries.join("")}trailer\n<< /Root 1 0 R /Size ${objects.length + 1} >>\nstartxref\n${result.length}\n%%EOF\n`)]);
}

test("conversation persists across compact, expanded and mobile Studio views", async ({ page }, info) => {
  test.skip(process.env.ROOTED_COWRITER_V2_FIXTURE !== "true", "Run with the isolated V2 fixture flags.");
  await page.goto("/api/v1/auth/login?persona=contributor");
  await page.waitForURL(url => !url.pathname.startsWith("/api/"));
  await page.goto(`/studies?church=${church}`);
  await page.getByRole("button", { name: "Study Co-Writer", exact: true }).click();
  const composer = page.getByRole("textbox", { name: "Message Study Co-Writer" });
  await expect(composer).toBeFocused();
  await composer.fill("I’m not sure what direction to take for prayer.");
  await composer.evaluate(node => {
    node.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }));
  });
  await expect(page.getByLabel("Conversation", { exact: true }).getByText("I’m not sure what direction to take for prayer.", { exact: true })).toHaveCount(0);
  await composer.press("Enter");
  if (process.env.STUDY_COWRITER_V2_TEXT_STREAM === "true") {
    const activeReply = page.getByRole("article", { name: "Live assistant reply" });
    await expect(activeReply.getByText("Start with honest prayer.")).toBeVisible();
    await expect(activeReply.getByText("Study Co-Writer", { exact: true })).toBeVisible();
    await expect(activeReply).toHaveCount(0);
  }
  await expect(page.getByText("Start with honest prayer.", { exact: false })).toBeVisible();
  await page.screenshot({ path: info.outputPath("compact-desktop.png") });
  await page.getByRole("link", { name: "Expand", exact: true }).click();
  await page.waitForURL(/\/cowriter\?.*thread=/);
  await expect(page.getByText("Start with honest prayer.", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: "Add attachments or context" }).click();
  await expect(page.getByRole("group", { name: "Attachment options" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /permission to use/ })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("attachment-menu.png") });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Attachment options" })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("expanded-desktop.png") });
  const pdf = await readFile("docs/member-experience-v2/incidents/cowriter-20261129/qa/synthetic-john-316.pdf");
  const docx = await officeFile("docx");
  const image = await sharp({ create: { width: 24, height: 24, channels: 3, background: "#225f55" } }).png().toBuffer();
  await page.locator("input[type=file]").setInputFiles([
    { name: "Prayer notes.txt", mimeType: "text/plain", buffer: Buffer.from("Synthetic notes about prayer.") },
    { name: "Discussion.md", mimeType: "text/markdown", buffer: Buffer.from("Tentative questions for review.") },
    { name: "Reading.pdf", mimeType: "application/pdf", buffer: pdf },
    { name: "Outline.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: docx },
    { name: "Teal.png", mimeType: "image/png", buffer: image },
  ]);
  await expect(page.getByRole("button", { name: "Remove Prayer notes.txt from message" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Discussion.md from message" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Reading.pdf from message" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Outline.docx from message" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove Teal.png from message" })).toBeVisible();
  await composer.fill("Adapt that for young adults.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("For young adults, invite each person", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Remove Discussion.md from message" }).click();
  const pptx = await officeFile("pptx");
  await page.locator("input[type=file]").setInputFiles({
    name: "Slides.pptx", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", buffer: pptx,
  });
  await expect(page.getByText("Slides.pptx · Partial text")).toBeVisible();
  if (process.env.STUDY_COWRITER_V2_VISUAL_DERIVATIVES === "true") {
    await page.getByRole("button", { name: "Remove Slides.pptx from message" }).click();
    await page.getByRole("button", { name: "Remove Teal.png from message" }).click();
    await page.locator("input[type=file]").setInputFiles({ name: "Scan.pdf", mimeType: "application/pdf", buffer: await scannedPdf() });
    await expect(page.getByRole("button", { name: "Remove Scan.pdf · page 1 from message" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove Scan.pdf · page 2 from message" })).toBeVisible();
    await page.getByRole("button", { name: "Remove Scan.pdf · page 2 from message" }).click();
    await page.getByRole("button", { name: "Remove Scan.pdf · page 1 from message" }).click();
    const clip = await readFile("research/Product Experience Initiative 20261031/mockups/media/studio-workflow.webm");
    await page.locator("input[type=file]").setInputFiles({ name: "Clip.webm", mimeType: "video/webm", buffer: clip });
    await expect(page.getByRole("button", { name: /Remove Clip\.webm · \d+\.\ds from message/ })).toHaveCount(2);
    await expect(page.getByText(/video frame samples at \d+\.\d, \d+\.\d, \d+\.\d seconds/)).toHaveCount(2);
  }

  const chunks = await page.evaluate(async () => {
    const thread = new URL(location.href).searchParams.get("thread");
    const church = new URL(location.href).searchParams.get("church");
    const controller = new AbortController();
    const response = await fetch(`/api/v1/churches/${church}/cowriter-v2/threads/${thread}/stream?after=0`, { signal: controller.signal });
    const reader = response.body!.getReader();
    const chunk = await reader.read();
    controller.abort();
    return { type: response.headers.get("content-type"), body: new TextDecoder().decode(chunk.value) };
  });
  expect(chunks.type).toContain("text/event-stream");
  expect(chunks.body).toContain("id: 1");
  await page.screenshot({ path: info.outputPath("cowriter-v2-expanded.png") });
  await page.route("**/cowriter-v2/threads/*/stream?**", route => route.abort());
  await page.reload();
  await expect(page.getByText("For young adults, invite each person", { exact: false })).toBeVisible();
  const polling = page.waitForResponse(response => response.url().includes("/events?after=") && response.ok());
  await polling;
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole("button", { name: "Add attachments or context" }).click();
  const tabletMenu = page.getByRole("group", { name: "Attachment options" });
  await expect(tabletMenu).toBeVisible();
  const tablet = await tabletMenu.boundingBox();
  expect(tablet!.x).toBeGreaterThanOrEqual(0);
  expect(tablet!.x + tablet!.width).toBeLessThanOrEqual(768);
  await page.screenshot({ path: info.outputPath("cowriter-v2-tablet.png") });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("region", { name: "Study Co-Writer", exact: true }).getByRole("link", { name: "Return to Study Studio", exact: true }).click();
  await page.getByRole("button", { name: "Study Co-Writer", exact: true }).click();
  await expect(page.getByText("For young adults, invite each person", { exact: false })).toBeVisible();
  const box = await page.getByRole("region", { name: "Study Co-Writer", exact: true }).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: info.outputPath("cowriter-v2-mobile.png") });
  await page.getByRole("button", { name: "Close Study Co-Writer" }).click();
  await expect(page.getByRole("button", { name: "Study Co-Writer", exact: true })).toBeFocused();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Study Co-Writer", exact: true }).click();
  await page.getByRole("link", { name: "Expand", exact: true }).click();
  await page.waitForURL(/\/cowriter\?.*thread=/);
  const path = new URL(page.url()).searchParams.get("thread");
  await page.route(new RegExp("/threads/" + path + "$"), async route => {
    if (route.request().method() !== "GET") return route.continue();
    const upstream = await route.fetch();
    const thread = await upstream.json();
    thread.turns.at(-1).result = {
      status: "confirmation_required", effectState: "staged", citations: [],
      text: "Here’s a proposed closing prayer for the study.",
      artifact: { kind: "revision.diff.v1", digest: "a".repeat(64), studyTitle: "Learning to Pray with Hope",
        section: "Study revision", before: "", after: "Two changes",
        changes: [{ label: "Add Opening Overview", after: "Explore how prayer makes room for hope." },
          { label: "Update Closing Prayer", before: "God, help us this week. Amen.",
            after: "Father, when words fail us, teach us to rely on your Spirit." }],
        expiresAt: new Date(Date.now() + 900_000).toISOString() },
    };
    await route.fulfill({ response: upstream, json: thread });
  });
  await page.reload();
  const proposal = page.getByRole("region", { name: "Proposed section revision" });
  await expect(proposal.getByRole("button", { name: "Apply revision" })).toBeVisible();
  await proposal.getByText("Update Closing Prayer").click();
  await expect(proposal.getByText("Father, when words fail us, teach us to rely on your Spirit.")).toBeVisible();
  await proposal.screenshot({ path: info.outputPath("structural-revision.png") });
});

test("an interrupted text connection recovers its original turn and an explicit cancel settles once", async ({ page }) => {
  test.skip(process.env.ROOTED_COWRITER_V2_FIXTURE !== "true" || process.env.STUDY_COWRITER_V2_TEXT_STREAM !== "true");
  await page.goto("/api/v1/auth/login?persona=contributor");
  await page.waitForURL(url => !url.pathname.startsWith("/api/"));
  const result = await page.evaluate(async churchId => {
    const session = await (await fetch("/api/v1/auth/session")).json();
    const root = `/api/v1/churches/${churchId}/cowriter-v2/threads`;
    const post = (url: string, body: unknown, accept = "application/json", signal?: AbortSignal) => fetch(url, {
      method: "POST", signal, headers: { "Content-Type": "application/json", Accept: accept, "X-CSRF-Token": session.csrfToken },
      body: JSON.stringify(body),
    });
    const { id } = await (await post(root, {})).json();
    const thread = root + "/" + id;
    const turn = { id: crypto.randomUUID(), text: "Recover this reply after disconnect." };
    const controller = new AbortController();
    const stream = await post(thread + "/turns", turn, "text/event-stream", controller.signal);
    const first = new TextDecoder().decode((await stream.body!.getReader().read()).value);
    controller.abort();
    const recovered = await (await post(thread + "/turns", turn)).json();
    const pending = { id: crypto.randomUUID(), text: "Cancel this reply." };
    // Wait for the first turn to settle before admitting the next one.
    for (let index = 0; index < 20; index++) {
      const snapshot = await (await fetch(thread)).json();
      if (snapshot.turns.find((item: { id: string; state: string }) => item.id === turn.id)?.state === "completed") break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    const pendingStream = await post(thread + "/turns", pending, "text/event-stream");
    const reader = pendingStream.body!.getReader();
    await reader.read();
    const canceled = await (await post(thread + "/turns/" + pending.id + "/cancel", {})).json();
    await reader.cancel();
    const snapshot = await (await fetch(thread)).json();
    return { first, recovered: recovered.id, expected: turn.id, canceled, states: snapshot.turns.map((item: { state: string }) => item.state) };
  }, church);
  expect(result.first).toContain('"type":"admitted"');
  expect(result.recovered).toBe(result.expected);
  expect(result.canceled).toEqual({ canceled: true });
  expect(result.states).toEqual(["completed", "canceled"]);
});

test("a synthetic MP4 supplies visual frames and aligned audio evidence through the composer", async ({ page }) => {
  test.skip(process.env.ROOTED_COWRITER_V2_AUDIO_FIXTURE !== "true" || process.env.STUDY_COWRITER_V2_VISUAL_DERIVATIVES !== "true");
  await page.goto("/api/v1/auth/login?persona=contributor");
  await page.waitForURL(url => !url.pathname.startsWith("/api/"));
  await page.goto(`/cowriter?church=${church}`);
  await page.getByRole("button", { name: "New chat" }).click();
  await page.getByRole("button", { name: "Add attachments or context" }).click();
  await expect(page.getByRole("group", { name: "Attachment options" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /permission to use/ })).toHaveCount(0);
  const clip = await readFile("frontend/e2e/fixtures/cowriter-synthetic-clip.mp4");
  await page.locator("input[type=file]").setInputFiles({ name: "Prayer.mp4", mimeType: "video/mp4", buffer: clip });
  await expect(page.getByRole("button", { name: /Remove Prayer\.mp4 · \d+\.\ds from message/ })).toHaveCount(2);
  await expect(page.getByText("Prayer.mp4 · Audio track · Video audio · timestamped transcript")).toBeVisible();
  await page.getByRole("textbox", { name: "Message Study Co-Writer" }).fill("Use the clip’s spoken and visual evidence.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await page.getByText("References and attached evidence", { exact: true }).click();
  await expect(page.getByText(/Video audio transcript 0\.27–1\.95s/)).toBeVisible();
  await expect(page.getByLabel("Conversation", { exact: true }).getByText(/video frame.*visual only/)).toHaveCount(2);
});
