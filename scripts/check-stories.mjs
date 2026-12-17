// Reproduce particular encounters through ordinary turns. Only the random
// stream and network are controlled. No injected role, action or clock.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url=new URL(process.argv[2]||'http://127.0.0.1:8769/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
const browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});
async function visit(width,seed,scenario) {
  const phone=width<600;
  const page=await browser.newPage({viewport:{width,height:phone?844:950},hasTouch:phone,isMobile:phone,
    reducedMotion:'no-preference',colorScheme:phone?'dark':'light'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(25000);
  await page.route('https://api.xiamimate.com/**',route=>route.abort());
  await page.addInitScript(seed=>{
    Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    const trace=window.trace=[];
    window.results=[];
    document.addEventListener('card-outcome',e=>window.results.push(e.detail),true);
    let previous='';
    new MutationObserver(()=>{
      const d=document.querySelector('.application-gallery')?.dataset;
      if (!d || previous===JSON.stringify(d)) return;
      previous=JSON.stringify(d);
      trace.push({time:performance.now(),...d});
    }).observe(document,{subtree:true,attributes:true,attributeFilter:[
      'data-cue','data-watching','data-answer','data-echo','data-story','data-cause']});
  },seed);
  try {
    await page.goto(url.href,{waitUntil:'commit'});
    const gallery=page.locator('.application-gallery');
    const read=()=>gallery.evaluate(el=>({...el.dataset}));
    const wait=attr=>page.locator('.application-gallery'+attr).waitFor();
    async function plane() {
      const replies=()=>page.evaluate(()=>window.results.filter(r=>r.kind==='paper'));
      if (scenario==='wary') {
        await wait('[data-cause=guard]');
        const {starter,to}=await read();
        assert.deepEqual([starter,to],['runner','cards']);
      }
      await wait('[data-story=fold]');
      const {from,to}=await read();
      const prop=page.locator('.story-flight');
      assert.equal(await prop.count(),1);
      assert.equal(await prop.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
      assert.deepEqual(await replies(),[]);
      if (scenario==='cancel-fold') {
        await page.keyboard.press('Escape');
        assert.deepEqual(await replies(),[]);
        return;
      }
      if (scenario==='wary') {
        assert.deepEqual(await page.evaluate(()=>window.results.filter(r=>r.kind==='bond')),[
          {kind:'bond',lead:from,to,result:'borrowed'},
          {kind:'bond',lead:to,to:from,result:'guarded'},
        ]);
        await wait('[data-story=decline]');
        await wait('[data-story=tuck]');
        assert.equal((await read()).from,from);
        assert.deepEqual(await replies(),[{kind:'paper',lead:from,to,reply:'decline',end:'keep',result:'done',owner:from}]);
        await prop.waitFor({state:'detached'});
        return;
      }
      await wait('[data-story=relent]');
      await wait('[data-story=throw]');
      assert.deepEqual(await replies(),[]);
      await wait('[data-story=tuck]');
      assert.equal((await read()).from,to);
      assert.deepEqual(await replies(),[{kind:'paper',lead:from,to,reply:'relent',end:'keep',result:'done',owner:to}]);
      await prop.waitFor({state:'detached'});
    }
    async function echo() {
      await wait('[data-echo]');
      const {starter,to,echo}=await read();
      const history=await page.evaluate(()=>window.trace);
      const source=history.find(e=>e.watching===starter && e.starter===to && e.cue===echo);
      assert.ok(source && history.at(-1).time-source.time>=3900);
      const owners=()=>page.locator('.habit-item[data-owner]').evaluateAll(nodes=>
        nodes.map(n=>[n.dataset.owner,n.closest('.app-card').dataset.key]));
      assert.deepEqual(await owners(),[[starter,starter]]);
      if (scenario==='interrupt') {
        await page.keyboard.press('Escape');
      } else {
        await wait('[data-echo][data-answer]');
        assert.equal((await read()).answer,scenario);
        if (scenario==='encourage') assert.deepEqual((await owners()).sort(),[[starter,starter],[to,to]].sort());
        if (scenario==='caught') await page.locator('.caught-blush').waitFor();
        await page.locator('[data-echo]').waitFor({state:'detached'});
      }
    }
    if (['tuck','cancel-fold','wary'].includes(scenario)) await plane();
    else await echo();
    await page.locator('.scene-control').click();
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.habit-item,.caught-blush,.story-flight,.walking,.prop-play').count(),0);
    assert.deepEqual(await read(),{filter:'featured'});
    assert.deepEqual(errors,[]);
    console.log('ok',width,seed,scenario);
  } finally { await page.close(); }
}
try {
  await Promise.all([visit(390,3,'encourage'),visit(390,431,'caught'),visit(1440,431,'interrupt'),
    visit(390,1430,'tuck'),visit(390,1430,'cancel-fold'),visit(390,977,'wary')]);
} finally {await browser.close();}
