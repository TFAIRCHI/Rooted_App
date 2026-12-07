import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, expect } = require(process.env.G04_PLAYWRIGHT_MODULE ?? '@playwright/test');
const { sourceCommit, images: imagePair } = JSON.parse((await readFile(new URL('./CANDIDATE.json', import.meta.url), 'utf8')).replace(/^\uFEFF/, ''));
const baseURL = 'http://127.0.0.1:3336';
const church = 'Grace Community Church';
const originalPath = '/c/grace/studies/69adb123-5bb6-4b01-b8a7-a5a4a197484b';
const psalmPath = '/c/grace/studies/567b3ce7-ddd7-4728-af26-48283ec5d362';
const evidenceDirectory = new URL(`./${process.env.G04_VISUAL_EVIDENCE_DIRECTORY ?? 'visual-evidence'}/`, import.meta.url);
const shortDesktop = process.argv.includes('--short-desktop');
const browser = await chromium.launch({ channel: 'chrome' });
const evidence = { sourceCommit, imagePair, baseURL, chrome: browser.version(), checks: [], blocked: [], pageErrors: [] };
await mkdir(evidenceDirectory, { recursive: true });

const primary = page => page.locator('.study-scripture-tools > .study-passage');
const sharing = page => page.locator('.study-sharing');
const capture = (page, name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, evidenceDirectory)), animations: 'disabled' });

async function newPage(width, height = 844) {
  const context = await browser.newContext({ baseURL, viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== baseURL || request.resourceType() === 'media' || /\/studies\/[^/]+\/(?:audio|image)$/.test(url.pathname)) {
      evidence.blocked.push({ origin: url.origin, path: url.pathname, type: request.resourceType() });
      await route.abort();
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => evidence.pageErrors.push(error.message));
  return page;
}

async function read(page, path, title) {
  const response = await page.goto(path);
  assert.equal(response.status(), 200);
  assert.equal(page.url(), `${baseURL}${path}`);
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Study tools' })).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
}

async function geometry(page) {
  return page.evaluate(() => {
    const rect = selector => {
      const { top, right, bottom, left, width } = document.querySelector(selector).getBoundingClientRect();
      return { top, right, bottom, left, width };
    };
    return {
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      article: rect('.study-article'),
      toolbar: rect('.study-reader-toolbar'),
      audio: rect('.study-audio-persistent'),
      panel: rect('.study-reference-panel'),
    };
  });
}

async function open(page, summary) {
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(summary.locator('..')).toHaveAttribute('open', '');
}

async function assertPublication(page, { path, title, reference, verses, shareReference, shareText }) {
  await read(page, path, title);
  const passage = primary(page);
  await expect(passage.locator('summary')).toHaveText(`${reference} · Primary passage`);
  await open(page, passage.locator('summary'));
  await expect(passage.getByText('KJV 1769', { exact: true })).toBeVisible();
  await expect(passage.locator('blockquote p')).toHaveText(verses);
  const share = sharing(page);
  await open(page, share.locator('summary'));
  await expect(share.locator('figcaption')).toHaveText(`${shareReference} · KJV 1769`);
  await expect(share.locator('blockquote')).toHaveText(shareText);
  await expect(share.getByText(church, { exact: true })).toBeVisible();
  await expect(share.getByRole('link')).toHaveAttribute('href', `${baseURL}${path}`);
  const copy = share.getByRole('button', { name: 'Copy card text' });
  await copy.focus();
  await page.keyboard.press('Enter');
  await expect(share.getByRole('status')).toHaveText('Verse card text copied.');
  const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  assert.equal(copied, `${church}\n${shareText}\n${shareReference} · KJV 1769\n${baseURL}${path}`);
  return { path, reference, verses, copied };
}

async function tabTo(page, locator, captureName) {
  for (let count = 0; count < 10 && !await locator.evaluate(el => el === document.activeElement); count++) await page.keyboard.press('Tab');
  await expect(locator).toBeFocused();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const focus = await locator.evaluate(el => {
    const bounds = el.getBoundingClientRect();
    const toolbar = document.querySelector('.study-reader-toolbar');
    const center = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
    return { text: el.textContent.trim(), top: bounds.top, bottom: bounds.bottom, viewportBottom: innerHeight, toolbarBottom: toolbar.getBoundingClientRect().bottom, toolbarPosition: getComputedStyle(toolbar).position, focusVisible: el.matches(':focus-visible'), frontmost: el.contains(center) };
  });
  if (captureName) await capture(page, captureName);
  const visibleTop = focus.toolbarPosition === 'sticky' ? Math.max(0, focus.toolbarBottom) : 0;
  assert.ok(focus.frontmost && focus.top >= visibleTop - 1 && focus.bottom <= focus.viewportBottom + 1, JSON.stringify(focus));
  return focus;
}

async function check(name, action) {
  if (shortDesktop && !['1440×600 desktop reference focus after scrolling', 'no browser exceptions or audio requests'].includes(name)) return;
  try {
    const detail = await action();
    evidence.checks.push({ name, result: 'PASS', detail });
    console.log(`PASS ${name}`);
  } catch (error) {
    evidence.checks.push({ name, result: 'FAIL', error: String(error.message) });
    console.log(`FAIL ${name}\n${error.message}`);
    process.exitCode = 1;
  }
}

const john = 'Then Simon Peter answered him, Lord, to whom shall we go? thou hast the words of eternal life.';
const psalm = 'A Psalm of David. The LORD [is] my shepherd; I shall not want.';

try {
  const desktop = await newPage(1440, 1100);
  await check('1440 desktop right rail and published John 6:68 share card', async () => {
    await read(desktop, originalPath, 'A welcoming home for the Word');
    const boxes = await geometry(desktop);
    assert.equal(boxes.scrollWidth, boxes.width);
    assert.ok(boxes.article.right < boxes.panel.left && boxes.toolbar.left === boxes.panel.left);
    assert.ok(boxes.panel.top >= boxes.toolbar.bottom && boxes.panel.top >= boxes.audio.bottom);
    const content = await assertPublication(desktop, { path: originalPath, title: 'A welcoming home for the Word', reference: 'John 6:68', verses: [`68 ${john}`], shareReference: 'John 6:68', shareText: john });
    await desktop.evaluate(() => scrollTo(0, 0));
    await capture(desktop, 'desktop-1440-expanded');
    return { boxes, content };
  });
  for (const height of [1100, 600]) {
    await check(`1440×${height} desktop reference focus after scrolling`, async () => {
      await desktop.setViewportSize({ width: 1440, height });
      await read(desktop, originalPath, 'A welcoming home for the Word');
      const summary = primary(desktop).locator('summary');
      await summary.evaluate(el => {
        const toolbar = document.querySelector('.study-reader-toolbar');
        window.scrollBy(0, el.getBoundingClientRect().top - toolbar.offsetHeight / 2);
      });
      await desktop.getByRole('button', { name: 'Save my place' }).focus();
      const referenceFocus = await tabTo(desktop, summary, `desktop-1440x${height}-scrolled-reference-focus`);
      const shareFocus = await tabTo(desktop, sharing(desktop).locator('summary'), `desktop-1440x${height}-scrolled-share-focus`);
      assert.ok(referenceFocus.top >= referenceFocus.toolbarBottom && referenceFocus.focusVisible, JSON.stringify(referenceFocus));
      assert.ok(shareFocus.top >= shareFocus.toolbarBottom && shareFocus.focusVisible, JSON.stringify(shareFocus));
      return { referenceFocus, shareFocus };
    });
  }
  await desktop.context().close();

  for (const width of [390, 320]) {
    const mobile = await newPage(width);
    await check(`${width} single column and keyboard access`, async () => {
      await read(mobile, originalPath, 'A welcoming home for the Word');
      const boxes = await geometry(mobile);
      assert.equal(boxes.scrollWidth, width);
      assert.ok(boxes.toolbar.bottom <= boxes.panel.top && boxes.panel.bottom <= boxes.article.top);
      assert.ok(boxes.panel.left === boxes.article.left && boxes.panel.right === boxes.article.right);
      await capture(mobile, `mobile-${width}`);
      await mobile.getByRole('button', { name: 'Save my place' }).focus();
      const focus = await tabTo(mobile, primary(mobile).locator('summary'));
      const shareFocus = await tabTo(mobile, sharing(mobile).locator('summary'));
      assert.ok(focus.focusVisible && shareFocus.focusVisible);
      return { boxes, focus, shareFocus };
    });
    await check(`${width} 200% text reflow and keyboard focus`, async () => {
      await read(mobile, originalPath, 'A welcoming home for the Word');
      await mobile.evaluate(() => {
        const nodes = [...document.querySelectorAll('body, body *')].filter(element => element instanceof HTMLElement && (element.matches('button, input, select, textarea, summary') || [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())));
        const sizes = nodes.map(element => parseFloat(getComputedStyle(element).fontSize));
        nodes.forEach((element, index) => { if (sizes[index] > 0) element.style.setProperty('font-size', `${sizes[index] * 2}px`, 'important'); });
      });
      assert.equal((await geometry(mobile)).scrollWidth, width);
      await mobile.getByRole('button', { name: 'Save my place' }).focus();
      const focus = await tabTo(mobile, primary(mobile).locator('summary'), `mobile-${width}-text200-reference-focus`);
      await mobile.keyboard.press('Enter');
      await expect(primary(mobile)).toHaveAttribute('open', '');
      const shareFocus = await tabTo(mobile, sharing(mobile).locator('summary'), `mobile-${width}-text200-share-focus`);
      assert.ok(focus.focusVisible && shareFocus.focusVisible);
      await mobile.keyboard.press('Space');
      await expect(sharing(mobile)).toHaveAttribute('open', '');
      const linkFocus = await tabTo(mobile, sharing(mobile).getByRole('link'), `mobile-${width}-text200-link-focus`);
      const copyFocus = await tabTo(mobile, sharing(mobile).getByRole('button', { name: 'Copy card text' }), `mobile-${width}-text200-copy-focus`);
      assert.ok(linkFocus.focusVisible && copyFocus.focusVisible);
      assert.equal((await geometry(mobile)).scrollWidth, width);
      return { focus, shareFocus, linkFocus, copyFocus };
    });
    await mobile.context().close();
  }

  const published = await newPage(390);
  await check('published Psalm range, related Scripture and canonical verse attribution', async () => {
    const content = await assertPublication(published, {
      path: psalmPath, title: 'Hope beside still waters', reference: 'Psalm 23:1–3',
      verses: [`1 ${psalm}`, '2 He maketh me to lie down in green pastures: he leadeth me beside the still waters.', '3 He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.'],
      shareReference: 'Psalm 23:1', shareText: psalm,
    });
    await open(published, published.locator('.study-related-passages > summary'));
    const related = published.locator('.study-related-passages .study-passage');
    await expect(related.locator('summary')).toHaveText('John 10:11');
    await open(published, related.locator('summary'));
    await expect(related.locator('blockquote')).toHaveText('11 I am the good shepherd: the good shepherd giveth his life for the sheep.');
    await expect(related.getByText('KJV 1769', { exact: true })).toBeVisible();
    await capture(published, 'mobile-390-published-psalm-and-related');
    return content;
  });
  await published.context().close();
  await check('no browser exceptions or audio requests', async () => {
    assert.deepEqual(evidence.pageErrors, []);
    assert.deepEqual(evidence.blocked.filter(({ type, path }) => type === 'media' || path.endsWith('/audio')), []);
    return { deniedRequestCount: evidence.blocked.length };
  });
} finally {
  await browser.close();
  await writeFile(new URL('results.json', evidenceDirectory), `${JSON.stringify(evidence, null, 2)}\n`);
}
