import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3335';
const churchId = '10000000-0000-4000-8000-000000000001';
const olderId = '69adb123-5bb6-4b01-b8a7-a5a4a197484b';
const olderTitle = 'A welcoming home for the Word';
const newerTitle = 'Hope beside still waters';
const newerSlot = '8c82fd81-78e0-407d-a962-4b6ed8d73843';
const homePath = '/c/grace';
const originalPath = `${homePath}/studies/${olderId}`;
const exactAudio = `/api/v1/public/churches/grace/studies/${olderId}/audio`;
const publicHome = '/api/v1/public/churches/grace/member-v2/homepage';
const builderApi = `/api/v1/churches/${churchId}/member-v2/homepage`;
const directory = new URL('./', import.meta.url);
const focused = process.argv.includes('--guest-followup');
const repair = process.argv.find(argument => /^--focus-repair-[12]$/.test(argument))?.slice(2);
const password = process.env.G04_VISUAL_MORGAN_PASSWORD;
if (!password && !focused && !repair) throw new Error('Set G04_VISUAL_MORGAN_PASSWORD from the synthetic stage handoff.');
if (!process.env.G04_VISUAL_IMAGE_PAIR) throw new Error('Supply the confirmed exact stage image pair.');

const browser = await chromium.launch({ channel: 'chrome' });
const evidence = { baseURL, chromium: browser.version(), imagePair: process.env.G04_VISUAL_IMAGE_PAIR, checks: [], measurements: [], audio: [], blocked: [] };
const chromeErrors = [];

function makeWav() {
  const sampleRate = 16000;
  const frames = sampleRate * 45;
  const buffer = Buffer.alloc(44 + frames * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i++) {
    buffer.writeInt16LE(Math.round(Math.sin(i * 2 * Math.PI * 440 / sampleRate) * 300), 44 + i * 2);
  }
  return buffer;
}

const wav = makeWav();
let explicitAudioPlay = false;
let pass = true;

async function browserPage(width, height, guest = false) {
  const context = await browser.newContext({ baseURL, viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block', ...(guest && { permissions: ['clipboard-read', 'clipboard-write'] }) });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== baseURL) {
      evidence.blocked.push({ kind: 'external', origin: url.origin });
      await route.abort();
      return;
    }
    const isAudio = /\/studies\/[^/]+\/audio$/.test(url.pathname);
    if (isAudio) {
      evidence.audio.push({ method: request.method(), path: url.pathname, explicitAudioPlay, range: request.headers().range ?? null });
      if (guest && explicitAudioPlay && url.pathname === exactAudio && request.method() === 'GET') {
        const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers().range ?? '');
        const start = range ? Number(range[1]) : 0;
        const end = range?.[2] ? Math.min(Number(range[2]), wav.length - 1) : wav.length - 1;
        assert.ok(start <= end, 'Fixture requested a valid PCM range');
        const body = wav.subarray(start, end + 1);
        await route.fulfill({
          status: range ? 206 : 200,
          contentType: 'audio/wav',
          headers: { 'accept-ranges': 'bytes', 'content-length': String(body.length), ...(range && { 'content-range': `bytes ${start}-${end}/${wav.length}` }) },
          body,
        });
        return;
      }
    }
    if (isAudio || request.resourceType() === 'media' || /\/studies\/[^/]+\/image$/.test(url.pathname)) {
      evidence.blocked.push({ kind: 'media', path: url.pathname });
      await route.abort();
      return;
    }
    await route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => chromeErrors.push(error.message));
  return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const heading = (page, name) => page.getByRole('heading', { name, exact: true });
const capture = (page, name, fullPage = false) => page.screenshot({ path: fileURLToPath(new URL(`${repair ? `${repair}-` : ''}${name}.png`, directory)), fullPage, animations: 'disabled' });

async function check(name, page, action) {
  if (focused && !['archive-title-reference-empty-and-latest', 'verified-reference-card-keyboard', 'denied-guest-and-foreign', 'enlarged-keyboard-focus'].includes(name)) return true;
  if (repair === 'focus-repair-1' && !['reading-save-reload-resume-keyboard', 'reader-and-archive-200-percent-text', 'enlarged-keyboard-focus', 'denied-guest-and-foreign', 'canonical-tablet'].includes(name)) return true;
  if (repair === 'focus-repair-2' && !['reading-save-reload-resume-keyboard', 'enlarged-keyboard-focus'].includes(name)) return true;
  try {
    const detail = await action();
    evidence.checks.push({ name, status: 'PASS', detail });
    console.log(`PASS ${name}`);
    return true;
  } catch (error) {
    const detail = password ? String(error.message).replaceAll(password, '[synthetic password]') : String(error.message);
    evidence.checks.push({ name, status: 'FAIL', detail });
    console.error(`FAIL ${name}: ${detail}`);
    await capture(page, `failed-${name}`).catch(() => {});
    pass = false;
    return false;
  }
}

async function json(page, path) {
  const response = await page.request.get(path, { maxRedirects: 0 });
  assert.ok(response.ok(), `${path} ${response.status()}`);
  return response.json();
}

async function read(page, path, title) {
  const response = await page.goto(path);
  assert.equal(response.status(), 200);
  await expect(heading(page, title)).toBeVisible();
  assert.equal(new URL(page.url()).pathname, path);
}

async function metrics(page, name) {
  const layout = await page.evaluate(() => {
    const sidebar = document.querySelector('.study-reader-toolbar');
    const article = document.querySelector('.study-article');
    const outside = [...document.querySelectorAll('main :is(button, summary, a, input, select, h1, h2, h3, blockquote, figcaption)')].filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && (rect.left < -1 || rect.right > innerWidth + 1);
    }).map(element => element.getAttribute('aria-label') ?? element.textContent.trim().slice(0, 85));
    return { width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth, outside,
      toolbarPosition: sidebar ? getComputedStyle(sidebar).position : null,
      articleTop: article?.getBoundingClientRect().top,
      toolbarHeight: sidebar?.getBoundingClientRect().height,
      targets: [...document.querySelectorAll('.study-reader-toolbar :is(button, select, input), .study-reference-panel summary')].map(element => ({ label: element.getAttribute('aria-label') ?? element.textContent.trim(), width: Math.round(element.getBoundingClientRect().width), height: Math.round(element.getBoundingClientRect().height) })).filter(item => item.width > 0) };
  });
  evidence.measurements.push({ name, ...layout });
  return layout.scrollWidth <= layout.width + 1 && layout.outside.length === 0;
}

const guest = await browserPage(390, 844, true);
const admin = await browserPage(1440, 900);
let churchName;
let newerPath;
try {
  if (focused || repair) {
    const home = await json(guest, publicHome);
    assert.equal(home.homepage.availability.modules.studyReader, true);
    churchName = home.church.churchName;
  }
  const baseline = await check('legacy-canonical-before-flag', guest, async () => {
    const home = await json(guest, publicHome);
    assert.equal(home.homepage.published, true);
    assert.equal(home.homepage.availability.modules.studyReader, false);
    churchName = home.church.churchName;
    await read(guest, originalPath, olderTitle);
    await expect(guest.locator('audio[controls]')).toHaveAttribute('preload', 'none');
    await expect(button(guest, 'Save my place')).toHaveCount(0);
    await expect(guest.getByRole('group', { name: 'Scripture references' })).toHaveCount(0);
    assert.deepEqual(evidence.audio, []);
    await capture(guest, 'legacy-390');
    return { churchName, originalPath, enhanced: false };
  });

  const published = baseline && await check('morgan-save-review-publish', admin, async () => {
    await admin.goto('/sign-in');
    await admin.getByText('Local demo username and password', { exact: true }).click();
    await admin.getByLabel('Username or email').fill('morgan.admin');
    await admin.getByLabel('Password', { exact: true }).fill(password);
    await admin.locator('details.local-sign-in').getByRole('button', { name: 'Sign in', exact: true }).click();
    await admin.waitForURL(url => url.pathname !== '/sign-in');
    await admin.goto(`/settings/homepage?church=${churchId}`);
    await expect(heading(admin, 'Your church, clearly named.')).toBeVisible();
    const start = button(admin, 'Start new draft');
    if (await start.isVisible()) await start.click();
    const tab = name => admin.getByRole('navigation', { name: 'Homepage tasks' }).getByRole('button', { name, exact: true });
    await tab('Sections').click();
    const toggle = admin.getByLabel('Enable enhanced study reading and listening');
    await expect(toggle).not.toBeChecked();
    await toggle.check();
    await button(admin, 'Save draft').click();
    await expect(admin.getByText('Draft saved. Preview this version before requesting approval or publishing.')).toBeVisible();
    const saved = await json(admin, builderApi);
    assert.equal(saved.configuration.modules.studyReader, true);
    assert.equal((await json(guest, publicHome)).homepage.availability.modules.studyReader, false);
    const exact = { schemaVersion: 1, bundleId: saved.bundleId, bundleHash: saved.bundleHash };
    const bindAction = (endpoint, name) => Promise.all([
      admin.waitForResponse(response => response.url().endsWith(`${builderApi}/${endpoint}`) && response.request().method() === 'POST'),
      button(admin, name).click(),
    ]).then(([response]) => {
      assert.ok(response.ok(), `${endpoint} ${response.status()}`);
      return response.request().postDataJSON();
    });
    await tab('Preview').click();
    assert.deepEqual(await bindAction('preview', 'Load saved preview'), exact);
    await expect(admin.getByText('This saved version enables Scripture references, sharing, and reading and audio resume on published studies.', { exact: true })).toBeVisible();
    await expect(button(admin, 'Publish reviewed homepage')).toBeDisabled();
    await capture(admin, 'builder-exact-preview');
    await admin.getByLabel('I reviewed this saved homepage, its identity, colors, and published study links.').check();
    assert.deepEqual(await bindAction('reviews', 'Confirm review of saved version'), exact);
    assert.equal((await json(guest, publicHome)).homepage.availability.modules.studyReader, false);
    const publish = await bindAction('publish', 'Publish reviewed homepage');
    assert.deepEqual({ schemaVersion: publish.schemaVersion, bundleId: publish.bundleId, bundleHash: publish.bundleHash }, exact);
    assert.ok(publish.reviewId);
    await expect.poll(async () => (await json(guest, publicHome)).homepage.availability.modules.studyReader).toBe(true);
    const after = await json(admin, builderApi);
    assert.equal(after.publicationVersion, saved.publicationVersion + 1);
    await capture(admin, 'builder-published');
    return { bundleId: exact.bundleId, publicationVersionBefore: saved.publicationVersion, publicationVersionAfter: after.publicationVersion };
  });

  if (published) {
    await check('archive-title-reference-empty-and-latest', guest, async () => {
      await guest.goto(homePath);
      const latest = guest.getByRole('region', { name: 'The latest study' });
      await expect(heading(latest, newerTitle)).toBeVisible();
      await expect(latest.getByText('Psalm 23:1–3', { exact: true })).toBeVisible();
      await expect(latest.getByText(/min read · estimate/)).toBeVisible();
      await expect(latest.getByText(/min listen · estimate/)).toBeVisible();
      assert.ok(await latest.locator('time').getAttribute('datetime'));
      newerPath = await latest.getByRole('link', { name: 'Read this study' }).getAttribute('href');
      await latest.getByText('Related passages', { exact: true }).click();
      await expect(latest.getByText('John 10:11', { exact: true })).toBeVisible();
      await capture(guest, 'home-archive-390', true);
      const search = guest.getByRole('searchbox', { name: 'Search previous studies' });
      const archive = guest.getByRole('region', { name: 'Previous studies' });
      for (const query of ['welcoming home', 'John 6:68', 'no-such-stage-verse']) {
        await search.fill(query);
        await Promise.all([guest.waitForURL(url => url.searchParams.get('q') === query), search.press('Enter')]);
        if (query.startsWith('no-such')) {
          await expect(archive.getByText('No previous studies match your search.')).toBeVisible();
          await expect(heading(archive, olderTitle)).toHaveCount(0);
          await capture(guest, 'archive-empty-390');
        } else {
          await expect(heading(archive, olderTitle)).toBeVisible();
          const item = archive.locator('article').filter({ has: heading(guest, olderTitle) });
          await expect(item.getByRole('link', { name: 'Read study' })).toHaveAttribute('href', originalPath);
          await expect(item.getByText('John 6:68', { exact: true })).toBeVisible();
          await expect(item.getByText(/min listen · estimate/)).toBeVisible();
        }
      }
      await archive.getByRole('link', { name: 'Clear search' }).click();
      await expect(heading(archive, olderTitle)).toBeVisible();
      return { newerPath, originalPath };
    });

    await check('verified-reference-card-keyboard', guest, async () => {
      await read(guest, originalPath, olderTitle);
      const references = guest.getByRole('group', { name: 'Scripture references' });
      const primary = references.locator('summary').filter({ hasText: 'John 6:68' });
      await expect(primary).toHaveText('John 6:68 · Primary passage');
      await primary.focus();
      await guest.keyboard.press('Enter');
      const kjvText = 'Then Simon Peter answered him, Lord, to whom shall we go? thou hast the words of eternal life.';
      await expect(references.locator('blockquote')).toContainText(kjvText);
      await expect(references.getByText('KJV 1769', { exact: true })).toBeVisible();
      const share = guest.locator('.study-sharing');
      await share.locator('summary').focus();
      await guest.keyboard.press('Space');
      await expect(share.locator('figcaption')).toHaveText('John 6:68 · KJV 1769');
      await expect(share.locator('blockquote')).toHaveText(kjvText);
      await expect(share.getByText(churchName, { exact: true })).toBeVisible();
      await expect(share.getByRole('link')).toHaveAttribute('href', `${baseURL}${originalPath}`);
      await button(guest, 'Copy card text').click();
      const copied = (await guest.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
      assert.equal(copied, `${churchName}\n${kjvText}\nJohn 6:68 · KJV 1769\n${baseURL}${originalPath}`);
      await capture(guest, 'reader-card-expanded-390', true);
      if (newerPath) {
        await read(guest, newerPath, newerTitle);
        await expect(references.locator('summary').filter({ hasText: 'Psalm 23:1–3' })).toBeVisible();
        await references.getByText('Related Scripture (1)', { exact: true }).click();
        await references.getByText('John 10:11', { exact: true }).click();
        await expect(references.getByText(/the good shepherd giveth his life for the sheep/)).toBeVisible();
      }
      return { reference: 'John 6:68', kjvText, originalPath, churchName, clipboard: true };
    });

    await check('reading-save-reload-resume-keyboard', guest, async () => {
      await read(guest, originalPath, olderTitle);
      const nav = guest.getByRole('navigation', { name: 'Study sections' });
      const jump = button(nav, 'Reflection');
      await jump.focus();
      await guest.keyboard.press('Enter');
      await expect(guest.locator('#reflection')).toBeFocused();
      const save = button(guest, 'Save my place');
      await save.focus();
      await guest.keyboard.press('Enter');
      await expect(guest.getByText('Reading place saved in this browser.')).toBeVisible();
      const stored = await guest.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.startsWith('rooted:reading-place:public:')))));
      assert.equal(stored.section, 'reflection');
      await guest.reload();
      await guest.evaluate(() => window.scrollTo(0, 0));
      await expect(button(guest, 'Resume reading')).toBeVisible();
      await button(guest, 'Resume reading').focus();
      await guest.keyboard.press('Enter');
      await expect(guest.getByText('Returned to your saved reading place.')).toBeVisible();
      await expect(guest.locator(`#${stored.section}`)).toBeFocused();
      const position = await guest.evaluate(() => ({ scrollY, top: document.activeElement.getBoundingClientRect().top, labelTop: document.activeElement.querySelector('.chapter-label').getBoundingClientRect().top, bottom: document.activeElement.getBoundingClientRect().bottom, toolbarBottom: document.querySelector('.study-reader-toolbar').getBoundingClientRect().bottom }));
      assert.ok(position.scrollY > 0 && position.bottom > position.toolbarBottom);
      await capture(guest, 'reader-keyboard-resume-390');
      if (repair) assert.ok(position.labelTop >= position.toolbarBottom - 1, JSON.stringify(position));
      if (repair === 'focus-repair-2') {
        await save.focus();
        await guest.keyboard.press('Enter');
        await expect(guest.getByText('Reading place saved in this browser.')).toBeVisible();
        const savedAgain = await guest.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.startsWith('rooted:reading-place:public:')))));
        assert.equal(savedAgain.section, 'reflection');
      }
      return { stored, position };
    });

    await check('responsive-reader-and-archive', guest, async () => {
      const clipped = [];
      for (const [width, height] of [[320, 844], [390, 844], [768, 900], [1280, 800], [1440, 900], [1920, 1080]]) {
        await guest.setViewportSize({ width, height });
        await read(guest, originalPath, olderTitle);
        await guest.locator('.study-passage > summary').click();
        await guest.locator('.study-sharing > summary').click();
        await guest.evaluate(() => window.scrollTo(0, 0));
        if (!await metrics(guest, `reader-${width}`)) clipped.push(`reader-${width}`);
        await capture(guest, `reader-${width}`);
        await guest.goto(`${homePath}?all=1#previous-studies`);
        await expect(guest.getByRole('searchbox')).toBeVisible();
        if (!await metrics(guest, `archive-${width}`)) clipped.push(`archive-${width}`);
        await capture(guest, `archive-${width}`);
      }
      assert.deepEqual(clipped, []);
    });

    await check('reader-and-archive-200-percent-text', guest, async () => {
      const clipped = [];
      for (const width of [320, 390, 1440]) {
        await guest.setViewportSize({ width, height: 844 });
        await read(guest, originalPath, olderTitle);
        await guest.locator('.study-passage > summary').click();
        await guest.locator('.study-sharing > summary').click();
        for (const surface of ['reader', 'archive']) {
          if (surface === 'archive') await guest.goto(`${homePath}?all=1#previous-studies`);
          await guest.evaluate(() => {
            const nodes = [...document.querySelectorAll('body, body *')].filter(element => element instanceof HTMLElement && (element.matches('button, input, select, textarea, summary') || [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())));
            const sizes = nodes.map(element => parseFloat(getComputedStyle(element).fontSize));
            nodes.forEach((element, index) => { if (sizes[index] > 0) element.style.setProperty('font-size', `${sizes[index] * 2}px`, 'important'); });
          });
          if (surface === 'reader') await guest.evaluate(() => window.scrollTo(0, 0));
          const name = `${surface}-text200-${width}`;
          if (!await metrics(guest, name)) clipped.push(name);
          await capture(guest, name);
        }
      }
      assert.deepEqual(clipped, []);
    });

    await check('synthetic-playback-seek-speed-rewind-and-reload', guest, async () => {
      await guest.setViewportSize({ width: 390, height: 844 });
      await read(guest, originalPath, olderTitle);
      const audio = guest.locator('audio');
      const state = () => audio.evaluate(player => ({ paused: player.paused, position: player.currentTime, duration: player.duration, speed: player.playbackRate, src: player.getAttribute('src') }));
      const before = await state();
      assert.equal(before.src, null);
      assert.deepEqual(evidence.audio, []);
      explicitAudioPlay = true;
      await button(guest, 'Play audio').focus();
      await guest.keyboard.press('Enter');
      await expect.poll(async () => (await state()).position).toBeGreaterThan(0.2);
      assert.equal((await state()).duration, 45);
      await expect(button(guest, 'Pause')).toBeVisible();
      await guest.getByRole('combobox', { name: 'Narration speed' }).selectOption('1.5');
      assert.equal((await state()).speed, 1.5);
      await capture(guest, 'reader-audio-playback-390');
      await button(guest, 'Pause').click();
      await expect(button(guest, 'Resume audio')).toBeVisible();
      const seek = guest.getByRole('slider', { name: 'Audio position' });
      await seek.focus();
      await guest.keyboard.press('Home');
      for (let i = 0; i < 32; i++) await guest.keyboard.press('ArrowRight');
      await expect.poll(async () => (await state()).position).toBe(32);
      await button(guest, 'Back 15s').click();
      await expect.poll(async () => (await state()).position).toBe(17);
      const requestsBeforeReload = evidence.audio.length;
      explicitAudioPlay = false;
      await guest.reload();
      await expect(button(guest, 'Resume audio')).toBeVisible();
      assert.equal((await state()).src, null);
      assert.equal(evidence.audio.length, requestsBeforeReload);
      explicitAudioPlay = true;
      await button(guest, 'Resume audio').click();
      await expect.poll(async () => (await state()).position).toBeGreaterThan(17);
      const resumed = await state();
      assert.ok(resumed.position < 20 && !resumed.paused);
      assert.ok(evidence.audio.length >= 2 && evidence.audio.every(entry => entry.explicitAudioPlay && entry.path === exactAudio && entry.method === 'GET'));
      await guest.goto(homePath);
      explicitAudioPlay = false;
      return { duration: 45, seekTo: 32, rewindTo: 17, resumedAt: resumed.position, requestsBeforeReload, fixture: 'locally generated 440 Hz PCM WAV fulfilled at the exact handler URL' };
    });

    await check('editor-advisory-read-only', admin, async () => {
      await admin.goto(`/studies?church=${churchId}&month=2026-10&slot=${newerSlot}`);
      const advisory = admin.locator('summary').filter({ hasText: 'Editorial checks' });
      await advisory.focus();
      await admin.keyboard.press('Enter');
      await expect(admin.getByText(/Suggestions are optional and intended for human review/)).toBeVisible();
      await capture(admin, 'editor-advisory');
      return { label: await advisory.textContent(), suggestions: await admin.getByRole('list', { name: 'Editorial suggestions' }).allTextContents() };
    });

    await check('denied-guest-and-foreign', guest, async () => {
      const unauthenticated = await guest.request.get(builderApi, { maxRedirects: 0 });
      assert.equal(unauthenticated.status(), 401);
      const experience = await guest.request.get(`/api/v1/public/churches/riverside/studies/${olderId}/experience`, { maxRedirects: 0 });
      assert.equal(experience.status(), 404);
      const foreignCanonical = await guest.goto(`/c/riverside/studies/${olderId}`);
      await expect(guest.getByText('This page could not be found.', { exact: true })).toBeVisible();
      await expect(heading(guest, olderTitle)).toHaveCount(0);
      await capture(guest, 'denied-foreign-390');
      return { unauthenticated: 401, foreignExperience: 404, foreignCanonicalHttp: foreignCanonical.status(), foreignCanonicalRendered: '404 page with no study content' };
    });

    await check('enlarged-keyboard-focus', guest, async () => {
      await guest.setViewportSize({ width: 320, height: 844 });
      await read(guest, originalPath, olderTitle);
      await guest.evaluate(() => {
        const nodes = [...document.querySelectorAll('body, body *')].filter(element => element instanceof HTMLElement && (element.matches('button, input, select, textarea, summary') || [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())));
        const sizes = nodes.map(element => parseFloat(getComputedStyle(element).fontSize));
        nodes.forEach((element, index) => { if (sizes[index] > 0) element.style.setProperty('font-size', `${sizes[index] * 2}px`, 'important'); });
      });
      const pass = guest.locator('.study-passage > summary');
      await button(guest, 'Save my place').focus();
      for (let i = 0; i < 8 && !await pass.evaluate(item => item === document.activeElement); i++) await guest.keyboard.press('Tab');
      await expect(pass).toBeFocused();
      const boxes = await guest.evaluate(() => {
        const focus = document.activeElement.getBoundingClientRect();
        const side = document.querySelector('.study-reader-toolbar');
        const toolbar = side.getBoundingClientRect();
        return { top: focus.top, bottom: focus.bottom, toolbarBottom: toolbar.bottom, position: getComputedStyle(side).position };
      });
      evidence.measurements.push({ name: 'keyboard-focus-text200-320', ...boxes });
      await capture(guest, 'reader-keyboard-text200-320');
      assert.ok(boxes.top >= Math.max(0, boxes.position === 'sticky' ? boxes.toolbarBottom - 1 : 0) && boxes.bottom <= 844, JSON.stringify(boxes));
      return boxes;
    });

    if (repair) await check('canonical-tablet', guest, async () => {
      await guest.setViewportSize({ width: 768, height: 1024 });
      await read(guest, originalPath, olderTitle);
      await guest.locator('.study-passage > summary').click();
      await guest.evaluate(() => window.scrollTo(0, 0));
      assert.ok(await metrics(guest, 'reader-768x1024'));
      await capture(guest, 'reader-768x1024');
      await guest.goto(`${homePath}?all=1#previous-studies`);
      await guest.getByRole('searchbox').scrollIntoViewIfNeeded();
      assert.ok(await metrics(guest, 'archive-768x1024'));
      await capture(guest, 'archive-768x1024');
    });
  } else {
    evidence.checks.push({ name: 'enhanced-guest-and-editor', status: 'NOT RUN', detail: 'The legacy baseline or real builder publication failed.' });
  }
  assert.deepEqual(chromeErrors, []);
} catch (error) {
  pass = false;
  evidence.checks.push({ name: 'walkthrough-runtime', status: 'FAIL', detail: password ? String(error.message).replaceAll(password, '[synthetic password]') : String(error.message) });
} finally {
  evidence.chromeErrors = chromeErrors;
  evidence.status = pass ? 'PASS' : 'FAIL';
  await writeFile(new URL(repair ? `visual-${repair}.json` : focused ? 'visual-guest-followup.json' : 'visual-walkthrough.json', directory), `${JSON.stringify(evidence, null, 2)}\n`);
  await browser.close();
}
process.exitCode = pass ? 0 : 1;
