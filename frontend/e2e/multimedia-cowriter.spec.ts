import { mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const church = '10000000-0000-4000-8000-000000000001';
const prefix = `/api/v1/churches/${church}`;
const artifactDir = process.env.STUDY_VIDEO_EVIDENCE_DIR ?? 'frontend/test-results/multimedia';
const transcript = `WEBVTT

00:00:10.000 --> 00:00:31.000
In John 6:68, Peter turns to Jesus and asks to whom they would go.

00:00:31.000 --> 00:00:58.000
Peter remembers that Jesus has the words of eternal life. When we face questions, we can bring them honestly to Christ.`;

test.skip(process.env.STUDY_VIDEO_E2E_FIXTURES !== 'true', 'Run against the isolated video adapters');
test.use({actionTimeout:8000});

async function login(page: Page, persona: string) {
  await page.goto(`/api/v1/auth/login?persona=${persona}`);
  await page.waitForURL(url => !url.pathname.startsWith('/api/'));
  const session = await page.request.get('/api/v1/auth/session');
  expect(session.status()).toBe(200);
  return (await session.json()).csrfToken as string;
}

async function command(page: Page, csrf: string, path: string, data: unknown, etag?: string, status = 201) {
  const response = await page.request.post(prefix + path, {
    data,
    headers: {
      'X-CSRF-Token': csrf,
      'Idempotency-Key': randomUUID(),
      ...(etag ? { 'If-Match': etag } : {}),
    },
  });
  expect(response.status(), await response.text()).toBe(status);
  return response.json();
}

async function playerFixture(page: Page, fails = false) {
  await page.route('https://www.youtube.com/iframe_api', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.YT = { Player: function(frame, options) {
      this.destroy = () => {};
      this.getPlayerState = () => Number(frame.dataset.playerState ?? -1);
      this.getCurrentTime = () => Number(frame.dataset.currentTime ?? 0);
      this.pauseVideo = () => { frame.dataset.playerState = '2'; frame.dataset.pausedAt = frame.dataset.currentTime; };
      this.loadVideoById = range => { frame.dataset.requestedRange = range.startSeconds + ':' + range.endSeconds; options.events.onAutoplayBlocked(); };
      this.playVideo = () => {};
      frame.addEventListener('fixture-video-ended', () => options.events.onStateChange({data:0}));
      setTimeout(options.events.onReady, 0);
      ${fails ? 'setTimeout(options.events.onError, 0);' : ''}
    } }; window.onYouTubeIframeAPIReady();`,
  }));
  await page.route('https://www.youtube-nocookie.com/embed/**', route => route.fulfill({
    contentType: 'text/html',
    body: '<body style="background:#29372e;color:#fff;font:16px system-ui;padding:1rem"><p>Local player fixture</p></body>',
  }));
}

test('video sources, clip edits, separate human approval, and resilient member playback', async ({page, browser}) => {
  test.setTimeout(150_000);
  await mkdir(artifactDir, { recursive:true });
  const evidence = (name: string) => `${artifactDir}/${name}.png`;
  await page.setViewportSize({width:1440,height:1050});
  const csrf = await login(page, 'anna.contributor');
  await playerFixture(page);
  const series = await command(page, csrf, '/series', {
    title:'Multimedia validation', weekAnchor:'2034-09-03', timeZone:'America/New_York', sermonIds:[],
  });
  const slot = await command(page, csrf, `/series/${series.id}/slots`, {
    localDate:'2034-09-05', localTime:'08:00', timeZone:'America/New_York', assigneeIds:['anna.contributor'],
  });
  const plan = await (await page.request.get(prefix + `/plans/${slot.planId}`)).json();
  let study = await command(page, csrf, `/plans/${plan.id}/content`, {mode:'manual'}, plan.etag);
  const contentPath = `/content/${study.id}`;
  const head = () => page.request.get(prefix + contentPath).then(response => response.json());
  study = await command(page, csrf, contentPath + '/revisions', {
    baseRevisionId:study.headRevisionId,
    payload:{
      schemaVersion:1,title:'Words of eternal life',body:'Read the surrounding verses in John 6.\n\nMemory verse: John 14:27. Read and verify the supplied KJV context before use.',
      discussionQuestion:'Why did Peter stay with Jesus?',reflection:'Where do you look for hope?',
      application:'Bring one honest question to Christ in prayer.',outboundPreview:'Study John 6 together.',references:['John 6:68'],
    },
  }, study.etag);
  await page.goto(`/studies?church=${church}&month=2034-09&slot=${slot.id}`);
  const studio = page.getByRole('region',{name:'Modular Study Studio'});
  await expect(studio).toBeVisible();
  const draftReader = page.frameLocator('iframe[title="Draft preview using the published reader"]');
  await expect(draftReader.getByText(/Peace I leave with you, my peace I give unto you/)).toBeVisible();
  await expect(draftReader.getByText(/Read and verify the supplied KJV context/)).toHaveCount(0);
  await studio.getByText('Video sources',{exact:true}).click();
  for (const [id, role] of [['videoTest01','primary'],['videoTest02','supplemental']]) {
    await studio.getByLabel('YouTube link').fill(`https://youtu.be/${id}`);
    await studio.getByRole('combobox',{name:'Teaching role',exact:true}).selectOption(role);
    const added = page.waitForResponse(response => response.url().endsWith('/video-sources') && response.request().method() === 'POST');
    await studio.getByRole('button',{name:'Add video',exact:true}).click();
    const response = await added;
    expect(response.status(), await response.text()).toBe(202);
    await expect(studio.getByLabel('YouTube link')).toBeEmpty();
  }
  await expect(studio.getByLabel('Teaching role for Teaching fixture')).toHaveValue('primary');
  await expect(studio.getByLabel('Teaching role for Supplemental fixture')).toHaveValue('supplemental');
  await studio.getByLabel('Teaching role for Supplemental fixture').scrollIntoViewIfNeeded();
  await page.screenshot({path:evidence('studio-sources')});
  await page.getByRole('button',{name:'Ask Study Co-Writer',exact:true}).click();
  const assistant = page.getByRole('dialog',{name:'Study Co-Writer'});
  const savedRevision = study.headRevisionId;
  const editRoute = '**/cowriter/messages';
  await page.route(editRoute, async route => {
    expect(new URL(route.request().url()).pathname).toBe(prefix + contentPath + '/cowriter/messages');
    expect(route.request().postDataJSON()).toMatchObject({baseRevisionId:savedRevision,savedStudyEdit:true});
    await route.fulfill({json:{id:randomUUID(),status:'completed',result:{
      text:'Here is a proposed opening for the September 5 draft.',
      studyEdit:{changes:[{placement:'beginning',title:'Why the words of Christ matter',text:'Peter points to Christ for eternal life.'}]},
    }}});
  });
  await assistant.getByRole('textbox',{name:'Message the Study Co-Writer'}).fill('Review the study on 9/5 and add a section at the beginning explaining the Scripture verses.');
  await assistant.getByRole('button',{name:'Send planning message'}).click();
  const reviewEdit = assistant.getByRole('region',{name:'Review study edit'});
  await expect(reviewEdit.getByRole('heading',{name:'Why the words of Christ matter'})).toBeVisible();
  await expect(reviewEdit.getByRole('button',{name:'Apply to draft'})).toBeVisible();
  await reviewEdit.getByRole('button',{name:'Dismiss proposal'}).click();
  await expect(reviewEdit).toBeHidden();
  expect((await head()).headRevisionId).toBe(savedRevision);
  await page.unroute(editRoute);
  await assistant.getByRole('button',{name:'Attach YouTube video'}).click();
  await expect(assistant.getByLabel('YouTube link')).toBeVisible();
  await page.screenshot({path:evidence('cowriter-attachment')});
  await page.keyboard.press('Escape');
  await expect(assistant).toBeHidden();
  const primary = studio.locator('li').filter({has:page.getByText('Teaching fixture',{exact:true})});
  await primary.getByText('Analyze an authorized transcript').click();
  await primary.getByLabel('Or paste timestamped transcript').fill(transcript);
  await primary.getByLabel('I have permission to submit this transcript for AI analysis.').check();
  await primary.getByRole('button',{name:'Analyze transcript',exact:true}).click();
  const processing = primary.getByText(/Waiting for analysis|Finding teaching segments/);
  await expect(processing).toBeVisible();
  await processing.evaluate(element => element.scrollIntoView({block:'center', behavior:'instant'}));
  await page.screenshot({path:evidence('analysis-in-progress')});
  await primary.getByText('Teaching segments (1)',{exact:true}).click();
  await expect(primary.getByText('Peter turns to Jesus for words of life.',{exact:true})).toBeVisible();
  await primary.getByRole('button',{name:'Add to study',exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:evidence('analysis-complete')});
  await primary.getByRole('button',{name:'Add to study',exact:true}).click();
  await expect.poll(async () => (await head()).head.payload.blocks?.find((block: {type:string}) => block.type === 'video_segment')?.video.reviewStatus).toBe('pending');
  study = await head();
  await command(page, csrf, contentPath + '/submit', {revisionId:study.headRevisionId,approverId:'james.contributor'}, study.etag, 422);
  const draftVideoRequest = page.waitForRequest(request =>
    request.url().startsWith('https://www.youtube-nocookie.com/embed/videoTest01?') &&
    request.frame().parentFrame()?.url().endsWith('/study-reader-preview.html') === true);
  await page.getByRole('button', { name: 'Preview reading', exact: true }).click();
  const fullPreview = page.getByRole('region', { name: 'Published reader draft preview' })
    .frameLocator('iframe[title="Draft preview using the published reader"]');
  const draftEmbed = fullPreview.getByTitle('YouTube video: Turning to Jesus');
  await expect(draftEmbed).toHaveAttribute('src', /start=10&end=58/);
  await draftEmbed.scrollIntoViewIfNeeded();
  const draftPlayer = fullPreview.frameLocator('iframe[title="YouTube video: Turning to Jesus"]');
  await expect(draftPlayer.getByText('Local player fixture')).toBeVisible();
  expect((await (await draftVideoRequest).allHeaders()).referer).toBe(new URL('/', page.url()).href);
  await draftEmbed.evaluate(frame => Object.assign((frame as HTMLIFrameElement).dataset, { playerState:'1', currentTime:'58' }));
  await expect(draftEmbed).toHaveAttribute('data-paused-at','58');
  const draftDocument = await fullPreview.locator('body').evaluate(body => body.ownerDocument.URL);
  expect(new URL(draftDocument).pathname).toBe('/study-reader-preview.html');
  const previewShell = await page.request.get(draftDocument);
  expect(previewShell.headers()['referrer-policy']).toBe('strict-origin-when-cross-origin');
  await page.getByRole('button', { name: 'Close reading preview', exact: true }).click();
  const block = studio.locator('.study-block').filter({has:page.getByRole('button',{name:/Turning to Jesus/})});
  await block.getByLabel('End time',{exact:true}).fill('0:50');
  await block.getByLabel('Introduction',{exact:true}).fill('Listen for how Peter responds to Jesus.');
  await block.getByRole('button',{name:'Preview selected range'}).click();
  await expect(block.locator('iframe')).toHaveAttribute('src',/start=10&end=50/);
  await block.locator('iframe').scrollIntoViewIfNeeded();
  await expect(block.frameLocator('iframe').getByText('Local player fixture')).toBeVisible();
  await page.screenshot({path:evidence('segment-preview')});
  await block.getByLabel('Start time',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:evidence('segment-editor')});
  await block.getByRole('button',{name:'Save changes',exact:true}).click();
  await expect.poll(async () => (await head()).head.payload.blocks?.find((item: {type:string}) => item.type === 'video_segment')?.video.endSeconds).toBe(50);
  await block.getByLabel(/I previewed this range/).check();
  await block.getByRole('button',{name:'Approve segment',exact:true}).click();
  await expect.poll(async () => (await head()).head.payload.blocks?.find((item: {type:string}) => item.type === 'video_segment')?.video.reviewStatus).toBe('approved');
  await block.getByText('Contributor review',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:evidence('segment-approved')});
  study = await head();
  study = await command(page, csrf, contentPath + '/revisions', {
    baseRevisionId: study.headRevisionId,
    payload: {...study.head.payload, blocks: [...study.head.payload.blocks, {
      id:randomUUID(), type:'application', title:'After the video', text:'Bring one honest question to prayer.',
    }]},
  }, study.etag);
  const blocked = await command(page, csrf, contentPath + '/submit', {revisionId:study.headRevisionId,approverId:'james.contributor'}, study.etag, 422);
  expect(blocked.message).toMatch(/authorize commercial and privacy use/);
  await page.goto(`/settings/integrations?church=${church}#study-video-policy`);
  const videoPermissions = page.getByRole('region',{name:'YouTube study permissions'});
  const publicationPermission = videoPermissions.locator('.settings-request').filter({hasText:'YouTube video in published studies'});
  await publicationPermission.getByText('Review and authorize',{exact:true}).click();
  await expect(publicationPermission.getByRole('button',{name:'Authorize video publication'})).toBeDisabled();
  await publicationPermission.getByRole('checkbox',{name:/I have reviewed YouTube’s platform terms/}).check();
  await publicationPermission.getByRole('checkbox',{name:/I have reviewed video use for our study audiences/}).check();
  await publicationPermission.getByRole('button',{name:'Authorize video publication'}).click();
  await expect(publicationPermission.getByText('Authorized',{exact:true})).toBeVisible();
  await page.screenshot({path:evidence('publication-policy')});
  study = await command(page, csrf, contentPath + '/submit', {revisionId:study.headRevisionId,approverId:'james.contributor'}, study.etag, 200);
  const reviewContext = await browser.newContext({viewport:{width:1440,height:1050}});
  const reviewer = await reviewContext.newPage();
  await playerFixture(reviewer);
  await login(reviewer, 'james.contributor');
  await reviewer.goto(`/studies?church=${church}&slot=${slot.id}&stage=review`);
  await expect(reviewer.getByTestId('content-approve')).toBeVisible();
  const reviewerVideo = reviewer.getByRole('region',{name:'Video segments in this revision'});
  await reviewerVideo.getByText('Turning to Jesus',{exact:true}).click();
  await expect(reviewerVideo.getByTitle('YouTube video: Turning to Jesus')).toHaveAttribute('src',/start=10&end=50/);
  await reviewerVideo.getByText('Turning to Jesus',{exact:true}).click();
  await reviewer.getByTestId('content-approve').scrollIntoViewIfNeeded();
  await reviewer.screenshot({path:evidence('study-review')});
  const decision = reviewer.waitForResponse(response => response.url().endsWith('/decisions'));
  await reviewer.getByTestId('content-approve').click();
  const approved = await decision;
  expect(approved.status(), await approved.text()).toBe(201);
  study = await approved.json();
  const published = await command(page, csrf, contentPath + '/publish-once', {
    revisionId:study.headRevisionId,approvalId:study.approvalId,
  }, study.etag);
  const admin = await reviewContext.newPage();
  const adminCsrf = await login(admin,'morgan.admin');
  await command(admin, adminCsrf, '/public-access', {action:'enable_read',evidence:'Isolated browser video fixture.'}, undefined, 200);
  const member = await browser.newPage();
  await playerFixture(member);
  await member.addInitScript(() => {
    HTMLMediaElement.prototype.play = async function() {};
    HTMLMediaElement.prototype.pause = function() {};
  });
  await member.route('**/audio?part=*', route => route.fulfill({ status: 204 }));
  const readerPath = `/c/grace/studies/${published.livePublicationId}`;
  await member.goto(readerPath);
  await expect(member.getByText(/Peace I leave with you, my peace I give unto you/)).toBeVisible();
  await expect(member.getByText(/Read and verify the supplied KJV context/)).toHaveCount(0);
  await expect(member.getByRole('heading',{name:'Turning to Jesus'})).toBeVisible();
  const embed = member.getByTitle('YouTube video: Turning to Jesus');
  await expect(embed).toHaveAttribute('src',/start=10&end=50/);
  await expect(embed).not.toHaveAttribute('src',/autoplay=1/);
  await embed.scrollIntoViewIfNeeded();
  await expect(member.frameLocator('iframe[title="YouTube video: Turning to Jesus"]')
    .getByText('Local player fixture')).toBeVisible();
  await embed.evaluate(frame => Object.assign((frame as HTMLIFrameElement).dataset, { playerState:'1', currentTime:'49.75' }));
  await expect(embed).not.toHaveAttribute('data-paused-at', /.+/);
  await embed.evaluate(frame => { (frame as HTMLIFrameElement).dataset.currentTime = '50.1'; });
  await expect(embed).toHaveAttribute('data-paused-at','50.1');
  const sectionMenu = member.locator('.study-navigation summary');
  const videoSection = member.getByRole('navigation',{name:'Study sections'});
  await expect(videoSection).toBeHidden();
  await sectionMenu.click();
  await expect(videoSection).toBeVisible();
  await videoSection.getByRole('button',{name:'Turning to Jesus'}).click();
  await expect(videoSection).toBeHidden();
  const listening = member.locator('.study-listening summary');
  const narration = member.getByLabel('Study narration');
  const playAudio = member.getByRole('button',{name:'Play audio',exact:true});
  await listening.click();
  await expect(playAudio).toBeHidden();
  await listening.click();
  await playAudio.click();
  await expect(narration).toHaveAttribute('src', /audio\?part=0$/);
  await narration.dispatchEvent('ended');
  await expect(embed).toHaveAttribute('data-requested-range','10:50');
  await expect(member.getByText('Press Play on the video or skip it to continue listening.')).toBeVisible();
  await embed.dispatchEvent('fixture-video-ended');
  await expect(narration).toHaveAttribute('src', /audio\?part=2$/);
  await narration.dispatchEvent('ended');
  await expect(member.getByText('You’ve reached the end of the study audio.')).toBeVisible();

  const memberData = await (await member.request.get(`/api/v1/public/churches/grace/studies/${published.livePublicationId}`)).json();
  expect(memberData.payload.blocks.find((item: {type:string}) => item.type === 'video_segment').video).toEqual({
    videoId:'videoTest01',startSeconds:10,endSeconds:50,
  });
  await member.screenshot({path:evidence('member-desktop'),fullPage:true});
  await member.setViewportSize({width:390,height:844});
  const rangeBounds = await embed.boundingBox();
  expect(rangeBounds!.width).toBeGreaterThanOrEqual(200);
  expect(rangeBounds!.height).toBeGreaterThanOrEqual(200);
  expect(rangeBounds!.x + rangeBounds!.width).toBeLessThanOrEqual(390);
  await sectionMenu.click();
  await expect(videoSection).toBeVisible();
  await member.screenshot({path:evidence('member-sections-mobile'),style:'nextjs-portal { display: none }'});
  await member.getByRole('navigation',{name:'Study sections'}).getByRole('button',{name:'Turning to Jesus'}).press('Escape');
  await expect(videoSection).toBeHidden();
  await member.screenshot({path:evidence('member-mobile'),fullPage:true});
  const failure = await browser.newPage({viewport:{width:390,height:844}});
  await playerFixture(failure,true);
  await failure.goto(readerPath);
  await expect(failure.getByText(/This video can’t play here/)).toBeVisible();
  await expect(failure.getByRole('link',{name:'Watch on YouTube'})).toHaveAttribute('href',/t=10s/);
  await failure.getByRole('button',{name:'Mark as complete'}).click();
  await expect(failure.getByRole('button',{name:'Completed'})).toBeVisible();
  await failure.screenshot({path:evidence('member-playback-failure'),fullPage:true,style:'nextjs-portal { display: none }'});
  await publicationPermission.getByRole('button',{name:'Revoke authorization'}).click();
  await publicationPermission.getByRole('button',{name:'Confirm revocation'}).click();
  await expect(publicationPermission.getByText('Revoked',{exact:true})).toBeVisible();
  await member.reload();
  await expect(member.getByRole('heading',{name:'Turning to Jesus'})).toBeVisible();
  await expect(member.getByTitle('YouTube video: Turning to Jesus')).toHaveCount(0);
  await reviewContext.close();
  await member.close();
  await failure.close();
});

test('the live YouTube player pauses at the saved endpoint if its native stop is lost', async ({ page }) => {
  test.skip(process.env.STUDY_VIDEO_E2E_LIVE_PLAYBACK !== 'true', 'Requires the authorized live YouTube recording');
  test.setTimeout(90_000);
  const csrf = await login(page, 'anna.contributor');
  const series = await command(page, csrf, '/series', {
    title:'Live playback boundary', weekAnchor:'2034-09-10', timeZone:'America/New_York', sermonIds:[],
  });
  const slot = await command(page, csrf, `/series/${series.id}/slots`, {
    localDate:'2034-09-12', localTime:'08:00', timeZone:'America/New_York', assigneeIds:['anna.contributor'],
  });
  const plan = await (await page.request.get(prefix + `/plans/${slot.planId}`)).json();
  const study = await command(page, csrf, `/plans/${plan.id}/content`, {mode:'manual'}, plan.etag);
  const videoId = 'I7Yx0DPqT1E';
  const source = await command(page, csrf, '/video-sources', {
    url:`https://www.youtube.com/watch?v=${videoId}`, role:'supplemental', studyId:study.id,
  }, undefined, 202);
  await expect.poll(async () => {
    const sources = await (await page.request.get(prefix + `/video-sources?studyId=${study.id}`)).json();
    return sources.items?.find((item:{id:string}) => item.id === source.id)?.playbackAvailable;
  }).toBe(true);
  await command(page, csrf, `/content/${study.id}/revisions`, {
    baseRevisionId:study.headRevisionId,
    payload:{
      schemaVersion:1, title:'God’s provision', body:'Consider the good Shepherd.', references:['Psalm 23:5'],
      discussionQuestion:'How does the Lord sustain us?', reflection:'Remember his provision.',
      application:'Give thanks in prayer.', outboundPreview:'Read Psalm 23.',
      blocks:[{
        id: randomUUID(), type:'video_segment', title:'God’s provision', text:'',
        video:{sourceId:source.id, videoId, startSeconds:111, endSeconds:117, reviewStatus:'pending'},
      }],
    },
  }, study.etag);
  let nativeEndRemoved = false;
  await page.route(url => url.hostname === 'www.youtube-nocookie.com' && url.pathname === '/embed/' + videoId, route => {
    const embed = new URL(route.request().url());
    if (embed.searchParams.get('end') === '117') nativeEndRemoved = true;
    embed.searchParams.delete('end');
    return route.continue({ url:embed.href });
  });
  await page.goto(`/studies?church=${church}&month=2034-09&slot=${slot.id}&stage=build`);
  await page.getByRole('button',{name:'Preview reading',exact:true}).click();
  const preview = page.getByRole('region',{name:'Published reader draft preview'})
    .frameLocator('iframe[title="Draft preview using the published reader"]');
  const iframe = preview.locator('iframe[src^="https://www.youtube-nocookie.com/embed/"]');
  await expect(iframe).toHaveAttribute('src',/start=111&end=117/);
  await iframe.scrollIntoViewIfNeeded();
  await expect.poll(() => nativeEndRemoved).toBe(true);
  const player = iframe.contentFrame();
  await player.getByRole('button',{name:'Play',exact:false}).first().click({timeout:20_000});
  const media = player.locator('video');
  await expect.poll(() => media.evaluate((video:HTMLVideoElement) => !video.paused && video.readyState >= 2), {timeout:15_000}).toBe(true);
  await expect.poll(() => media.evaluate((video:HTMLVideoElement) => video.paused), {timeout:15_000}).toBe(true);
});
