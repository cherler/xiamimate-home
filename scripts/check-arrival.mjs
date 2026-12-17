// Exercise the actual published files. Hold the world response until after
// paint so that even a very fast machine exercises the hand-off.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url=new URL(process.argv[2]||'http://127.0.0.1:8769/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
const browser=await chromium.launch(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{});
const first='.application-gallery[data-cue] .habit-item';
const idle='.scene-control[data-director]';

async function exercise(width, scenario) {
  const mobile=width<600;
  const fast=scenario==='fast' || scenario==='return';
  const page=await browser.newPage({viewport:{width,height:mobile?844:950},
    isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light',
    javaScriptEnabled:scenario!=='static',reducedMotion:scenario==='reduce'?'reduce':'no-preference'});
  page.setDefaultTimeout(3500);
  const errors=[];
  let release, requests=0, codes=0, worlds=0;
  const gate=new Promise(r=>{release=r});
  const local=url.origin;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*', async route=>{
    const target=new URL(route.request().url());
    if(target.origin!==local) {
      if(target.pathname.endsWith('/cards/plan')) requests++;
      return route.abort();
    }
    if(target.pathname.endsWith('/world.min.js')) {
      worlds++;
      if(scenario==='fail' || scenario==='solo') return route.abort();
      if(scenario!=='coffee') await gate;
    }
    if(target.pathname.includes('/assets/support/')) codes++;
    if(scenario==='coffee' && target.pathname==='/cards/cover.webp') await gate;
    if(scenario==='links' && target.pathname==='/runner/') return route.fulfill({body:'OK'});
    if(scenario==='fail' && target.pathname.endsWith('.webp')) return route.abort();
    return route.continue();
  });
  await page.addInitScript(reproduceReturn=>{
    if(reproduceReturn) {
      let seed=1103;
      Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    }
    window.cues=[];
    new MutationObserver(list=>{
      for(const item of list) {
        if(item.target.dataset.cue) window.cues.push(item.target.dataset.starter);
      }
    }).observe(document,{attributes:true,attributeFilter:['data-cue'],subtree:true});
  },scenario==='return');
  const n=()=>page.locator('.app-card:visible').count();
  const cues=()=>page.evaluate(()=>window.cues);
  const ready=()=>page.waitForSelector(idle,{state:'attached'});
  const press=selector=>mobile?page.locator(selector).first().tap():page.locator(selector).first().click();
  try {
    await page.goto(url.href,{waitUntil:'commit'});
    if(scenario==='static') {
      await page.waitForSelector('.card-primary');
      assert.equal(await n(),9);
      await press('[data-support-open]');
      await press('#support-tab-alipay');
      await page.waitForSelector('#support-panel-alipay img');
      await press('.support-close');
      await page.waitForSelector('#support',{state:'hidden'});
      await page.goto(new URL('#works',url).href,{waitUntil:'commit'});
      assert.equal(await n(),12);
      assert.equal(requests,0);
      assert.deepEqual(errors,[]);
      console.log('ok',width,scenario);
      return;
    }
    await page.waitForSelector('.gallery-filters');
    assert.equal(await n(),9);
    if(scenario==='solo') {
      await page.waitForSelector(first);
      await page.waitForSelector('.scene-control',{state:'hidden'});
      assert.equal((await cues()).length,1);
      assert.equal(await page.locator('.habit-item').count(),0);
      assert.equal(requests,0);
    } else if(scenario==='coffee') {
      await page.waitForSelector(first);
      assert.equal(codes,0,'background preload waits for the three leading covers');
      await press('[data-support-open]');
      await page.waitForSelector('#support.is-open');
      await page.waitForFunction(()=>[...document.querySelectorAll('.support-code img')].every(i=>i.naturalWidth));
      assert.equal(codes,2);
      await press('#support-tab-alipay');
      await page.waitForSelector('#support-panel-alipay img');
    } else if(scenario==='reduce') {
      await page.waitForTimeout(950);
      assert.deepEqual(await cues(),[]);
      assert.equal(requests,0);
      assert.equal(worlds,0);
      assert.equal(await page.locator('.scene-control').isVisible(),false);
      release();
      await page.emulateMedia({reducedMotion:'no-preference'});
      await ready();
      await page.waitForSelector(first);
    } else if(scenario==='fail' || scenario==='links') {
      await press('button[data-filter=all]');
      assert.equal(await n(),12);
      await press('button[data-filter=featured]');
      await press('[data-support-open]');
      await page.waitForSelector('#support.is-open');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#support',{state:'hidden'});
      if(scenario==='links') {
        await press('.card-primary');
        await page.waitForURL('**/runner/',{waitUntil:'commit'});
      }
    } else {
      if(fast) release();
      await page.waitForSelector(first);
      assert.equal((await cues()).length,1);
      const actor=(await cues())[0];
      assert.ok((mobile?['runner','cards']:['runner','cards','chess']).includes(actor));
      if(!fast) assert.equal(requests,0);
      if(scenario==='pause') await press('.scene-control');
      if(scenario==='filter') await press('button[data-filter=learning]');
      if(scenario==='esc') await page.keyboard.press('Escape');
      if(scenario==='reduce-mid') await page.emulateMedia({reducedMotion:'reduce'});
      if(scenario==='late') await page.waitForTimeout(2350);
      release();
      await ready();
      if(scenario==='handoff') {
        assert.equal(await page.locator(first).count(),1,'controls ready while the solo is still playing');
        await page.waitForFunction(()=>[...document.querySelectorAll('.support-code img')].every(i=>i.naturalWidth));
        assert.equal(codes,2,'both codes warm automatically');
      }
      if(scenario==='takeover') {
        assert.equal(await page.locator(first).count(),1);
        if(mobile) await press('.scene-control');
        else {
          const card=page.locator('.app-card').first();
          const {x,y}=await card.boundingBox();
          await page.mouse.move(x+110,y+80);
          await page.mouse.down();
          await page.mouse.move(x+147,y+105,{steps:3});
          assert.equal(await page.locator('.app-card.dragging').count(),1);
          await page.mouse.up();
          await page.keyboard.press('Escape');
          assert.equal(await page.locator('.app-card.placed').count(),0);
        }
        assert.equal(await page.locator('.habit-item').count(),0);
      }
      if (fast) {
        // A real hand-off has its own hold, tug and return. Limit the extra
        // wait to that move and keep the old bound for ordinary openings.
        const step='.application-gallery[data-recess="tiptoe"]';
        if (scenario==='return' && !mobile) await page.waitForSelector(step);
        const done='.application-gallery:not([data-cue]):not([data-recess])';
        const borrow='.prop-play[data-kind="borrow"]';
        await page.waitForSelector(done+','+borrow,{state:'attached',timeout:4400});
        if (await page.locator(borrow).count()) {
          await page.waitForSelector(done,{state:'attached',timeout:6500});
        }
        await page.waitForTimeout(500);
      } else await page.waitForTimeout(scenario==='handoff'?2200:1300);
      assert.equal((await cues()).length,1,'only one opening');
      assert.equal(await page.locator('.habit-item,.walking,.prop-play').count(),0);
      if(scenario==='filter') assert.equal(await n(),1);
      if(scenario==='pause' || scenario==='reduce-mid') {
        assert.equal(requests,0);
        if (scenario==='pause') assert.equal(await page.locator('.scene-control').getAttribute('aria-pressed'),'false');
      }
    }
    assert.deepEqual(errors,[]);
    console.log('ok',width,scenario);
  } finally { release(); await page.close(); }
}
try {
  for(const mode of (process.env.MODES||'handoff,takeover,late,fast,return,pause,filter,esc,reduce,reduce-mid,fail,solo,static,links,coffee').split(','))
    await Promise.all([1440,390].map(w=>exercise(w,mode)));
} finally { await browser.close(); }
