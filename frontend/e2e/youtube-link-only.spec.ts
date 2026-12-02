import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

test.skip(process.env.STUDY_VIDEO_E2E_LIVE !== 'true','Requires authorized Google and Azure test inference.');
test.use({actionTimeout:16_000});

const church = '10000000-0000-4000-8000-000000000001';
const videoId = 'I7Yx0DPqT1E';
const videoTitle = 'Overflow | Pastor CT Townsend';
const prefix = `/api/v1/churches/${church}`;
const evidenceDir = process.env.STUDY_VIDEO_EVIDENCE_DIR ?? 'frontend/test-results/multimedia';

async function login(page: Page, persona: string) {
  await page.goto(`/api/v1/auth/login?persona=${persona}`);
  await page.waitForURL(url => !url.pathname.startsWith('/api/'));
  return (await (await page.request.get('/api/v1/auth/session')).json()).csrfToken as string;
}

async function command(page: Page, csrf: string, path: string, data: unknown, status = 200, etag?: string) {
  const response=await page.request.post(prefix+path,{
    data,headers:{'X-CSRF-Token':csrf,'Idempotency-Key':randomUUID(),...(etag?{'If-Match':etag}:{})},
  });
  expect(response.status(),await response.text()).toBe(status);
  return response.json();
}

test('authorized YouTube URL reaches a real provider, grounded study, separate approval and member player',async({page,browser})=>{
  test.setTimeout(360_000);
  await mkdir(evidenceDir,{recursive:true});
  const csrf=await login(page,'anna.contributor');
  const policy=await (await page.request.get(prefix+'/study-video-policy')).json();
  expect(policy.approvalScope).toBe('platform');
  expect(policy.decisions).toEqual([]);
  await page.goto(`/studies?church=${church}`);
  await page.getByRole('button',{name:'Open Study Co-Writer'}).click();
  const assistant=page.getByRole('dialog',{name:'Study Co-Writer'});
  await assistant.getByRole('button',{name:'Attach YouTube video'}).click();
  await assistant.getByLabel('YouTube link').fill(`https://www.youtube.com/watch?v=${videoId}`);
  await assistant.getByRole('combobox',{name:'Teaching role',exact:true}).selectOption('primary');
  const registration=page.waitForResponse(response=>response.url().endsWith('/video-sources')&&response.request().method()==='POST');
  await assistant.getByRole('button',{name:'Add video',exact:true}).click();
  const added=await registration;
  expect(added.status(),await added.text()).toBe(202);
  const sourceId=(await added.json()).id;
  const sourceRow=assistant.locator('li').filter({has:page.getByText(videoTitle,{exact:true})});
  await sourceRow.getByText('Analyze from YouTube',{exact:true}).click();
  await sourceRow.getByRole('checkbox',{name:'I have permission to submit this video for AI analysis.'}).check();
  const submitted=page.waitForResponse(response=>response.url().endsWith('/analyze')&&response.request().method()==='POST');
  await sourceRow.getByRole('button',{name:'Analyze video',exact:true}).click();
  const job=await submitted;
  expect(job.status(),await job.text()).toBe(202);
  expect(job.request().postDataJSON()).toEqual({mode:'youtube',rightsConfirmed:true});
  await expect(assistant.getByRole('status').filter({hasText:'Video processing is underway'})).toBeVisible();
  const getSource=async()=>{
    const response=await page.request.get(prefix+'/video-sources');
    const data=await response.json();
    return data.items?.find((item:{id:string})=>item.id===sourceId);
  };
  await expect.poll(async()=>(await getSource())?.status,{timeout:150_000}).toBe('ready');
  const analyzed=await getSource();
  expect(analyzed.analysis.provenance).toBe('youtube_gemini');
  expect(analyzed.analysis.candidates.length).toBeGreaterThan(0);
  await page.keyboard.press('Escape');

  const teaching=analyzed.analysis.candidates.find((item:{contextComplete:boolean})=>item.contextComplete);
  expect(teaching,'The approved recording must yield at least one contextually complete excerpt.').toBeTruthy();
  const date=new Date(Date.now()+5*86400_000).toISOString().slice(0,10);
  const workflow='/study-workflows';
  let run=await command(page,csrf,workflow,{
    createNewSeries:true,assigneeId:'anna.contributor',localTime:'08:00',videoSourceIds:[sourceId],reviewed:true,rightsConfirmed:true,batch:true,
    task:`Create exactly one Bible study for adults with a mix of Bible knowledge, on ${date}. Use Psalm 23:5 as a Scripture foundation for this companion teaching topic from our sermon: ${teaching.title}. Develop the specific theme from the chosen clip. Use this analyzed sermon as the primary teaching source, place one relevant verified clip for that topic before reflection, and end with one practical action. Use KJV and the passage as the foundation. Do not ask about timing or audience.`,
  });
  async function readRun(){
    const response=await page.request.get(prefix+workflow+'/'+run.id);
    return response.json();
  }
  await expect.poll(async()=>Boolean((await readRun()).plan),{timeout:75_000}).toBe(true);
  run=await readRun();
  run=await command(page,csrf,`${workflow}/${run.id}/plan`,{version:run.version,plan:run.plan});
  run=await command(page,csrf,`${workflow}/${run.id}/confirm`,{
    version:run.version,planHash:run.planHash,sourceHash:run.sourceHash,profileHash:run.profileHash,confirmed:true,
  });
  await expect.poll(async()=>(await readRun()).state,{timeout:90_000}).toBe('drafts_saved');
  run=await readRun();
  expect(run.mapping).toHaveLength(1);
  const day=run.mapping[0];
  const contentPath=`/content/${day.contentId}`;
  const head=async()=>await (await page.request.get(prefix+contentPath)).json();
  let study=await head();
  const videos=study.head.payload.blocks?.filter((block:{type:string})=>block.type==='video_segment');
  expect(videos).toHaveLength(1);
  const video=videos[0];
  expect(video,JSON.stringify({status:run.state,warnings:run.reviews,payload:study.head.payload})).toBeTruthy();
  expect(video.video.reviewStatus).toBe('pending');
  const candidate=analyzed.analysis.candidates.find((item:{id:string})=>item.id===video.video.candidateId);
  expect(candidate).toBeTruthy();
  expect(video.video.videoId).toBe(videoId);

  await page.goto(`/studies?church=${church}&month=${day.date.slice(0,7)}&slot=${day.slotId}`);
  const studio=page.getByRole('region',{name:'Modular Study Studio'});
  await page.getByRole('button', { name: 'Preview reading', exact: true }).click();
  const draftReader = page.getByRole('region', { name: 'Published reader draft preview' })
    .frameLocator('iframe[title="Draft preview using the published reader"]');
  const embedSelector = 'iframe[src^="https://www.youtube-nocookie.com/embed/"]';
  const draftEmbed = draftReader.locator(embedSelector);
  await expect(draftEmbed).toHaveAttribute('src', new RegExp(`start=${video.video.startSeconds}&end=${video.video.endSeconds}`));
  await draftEmbed.scrollIntoViewIfNeeded();
  const draftPlayer = draftReader.frameLocator(embedSelector);
  const draftPlay = draftPlayer.getByRole('button', { name: 'Play', exact: false }).first();
  await expect(draftPlay).toBeVisible({ timeout: 25_000 });
  await draftPlay.click();
  await expect.poll(() => draftPlayer.locator('video').evaluate((media: HTMLVideoElement) => !media.paused)).toBe(true);
  await page.screenshot({path:`${evidenceDir}/youtube-live-draft-preview.png`,mask:[draftEmbed],maskColor:'#26382c'});
  await page.getByRole('button', { name: 'Close reading preview', exact: true }).click();
  const heading=studio.getByRole('button',{name:new RegExp('^'+video.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))});
  await heading.click();
  const block=studio.locator('.study-block.selected');
  await block.getByRole('button',{name:'Preview selected range'}).click();
  await expect(block.locator('iframe')).toHaveAttribute('src',new RegExp(`start=${video.video.startSeconds}&end=${video.video.endSeconds}`));
  await block.locator('iframe').scrollIntoViewIfNeeded();
  const contributorPlay=block.frameLocator('iframe').getByRole('button',{name:'Play',exact:false}).first();
  await expect(contributorPlay).toBeVisible({timeout:25_000});
  await page.screenshot({path:`${evidenceDir}/youtube-live-contributor.png`,mask:[block.locator('iframe')],maskColor:'#26382c'});
  await contributorPlay.click();
  await block.getByRole('checkbox',{name:/I previewed this range/}).check();
  await block.getByRole('button',{name:'Approve segment',exact:true}).click();
  await expect.poll(async()=>(await head()).head.payload.blocks.find((item:{id:string})=>item.id===video.id).video.reviewStatus).toBe('approved');
  study=await head();
  study=await command(page,csrf,contentPath+'/submit',{revisionId:study.headRevisionId,approverId:'james.contributor'},200,study.etag);

  const reviewer=await browser.newPage();
  const reviewCsrf=await login(reviewer,'james.contributor');
  study=await command(reviewer,reviewCsrf,contentPath+'/decisions',{
    revisionId:study.headRevisionId,expectedHash:study.head.hash,decision:'approve',reason:'',
  },201,study.etag);
  const published=study.livePublicationId?study:await command(page,csrf,contentPath+'/publish-once',{
    revisionId:study.headRevisionId,approvalId:study.approvalId,
  },201,study.etag);
  const admin=await browser.newPage();
  const adminCsrf=await login(admin,'morgan.admin');
  await command(admin,adminCsrf,'/public-access',{action:'enable_read',evidence:'Isolated live-provider acceptance.'});
  await admin.close();
  const reader=await browser.newPage({viewport:{width:390,height:844}});
  await reader.goto(`/c/grace/studies/${published.livePublicationId}`);
  await expect(reader.getByRole('heading',{name:video.title,exact:true,level:2})).toBeVisible();
  const frame=reader.getByTitle(`YouTube video: ${video.title}`);
  await expect(frame).toHaveAttribute('src',new RegExp(`start=${video.video.startSeconds}&end=${video.video.endSeconds}`));
  await frame.scrollIntoViewIfNeeded();
  await expect(reader.frameLocator('iframe').getByRole('button',{name:'Play',exact:false}).first()).toBeVisible({timeout:25_000});
  await reader.screenshot({path:`${evidenceDir}/youtube-live-member.png`,style:'nextjs-portal { display: none }',mask:[frame],maskColor:'#26382c'});
  await writeFile(`${evidenceDir}/youtube-live-workflow.json`,JSON.stringify({
    source:videoId, provider:analyzed.analysis.model, provenance:analyzed.analysis.provenance,
    candidate:{startSeconds:candidate.startSeconds,endSeconds:candidate.endSeconds,evidenceSeconds:candidate.evidenceSeconds},
    placement:study.head.payload.blocks.map((item:{type:string})=>item.type),
    humanReview:'isolated test accounts',releaseEnvironment:'isolated loopback with disposable PostgreSQL',
    metadata:process.env.ROOTED_URL_TEST_METADATA_KEY?'live YouTube Data API':'verified sample observations supplied through a test adapter',
  },null,2)+'\n');
  await reviewer.close();
  await reader.close();
});
