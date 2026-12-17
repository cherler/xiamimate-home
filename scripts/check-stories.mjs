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
    // The 430 ms tuck can fall entirely between two locator retries.
    const wait=attr=>page.waitForFunction(attr=>!!document.querySelector('.application-gallery'+attr),attr);
    async function handsAt(stage,progress,owner,gripping) {
      await page.waitForFunction(({stage,progress})=>{
        const clock=document.querySelector('.story-flight')?.getAnimations()[0];
        return clock?.id===stage && clock.effect.getComputedTiming().progress>=progress;
      },{stage,progress});
      const info=await page.evaluate(owner=>{
        const hands=[...document.querySelectorAll('.paper-hands [data-owner="'+owner+'"]')];
        return {
          count:hands.length,
          free:hands.every(e=>getComputedStyle(e).pointerEvents==='none' && e.getBoundingClientRect().width>=28),
          closed:hands.filter(e=>getComputedStyle(e.querySelector('.gripping')).opacity==='1').length,
          planes:document.querySelectorAll('.story-flight').length,
        };
      },owner);
      assert.deepEqual(info,{count:2,free:true,closed:gripping?2:0,planes:1},stage);
    }
    async function checkOffer(from,to) {
      await page.waitForFunction(()=>{
        const a=document.querySelector('.story-flight')?.getAnimations()[0];
        return a?.effect.getComputedTiming().progress>.39;
      });
      const result=await page.evaluate(([from,to])=>{
        const el=document.querySelector('.story-flight');
        const center=el=>{const r=el.getBoundingClientRect();return r.top+r.height/2;};
        const rect=id=>document.querySelector('.app-card[data-key="'+id+'"]').getBoundingClientRect();
        const a=rect(from),b=rect(to);
        const stop=document.querySelector('.prop-play[data-kind=offer] .prop-answer');
        const gap=a.top<b.top?(a.bottom+b.top)/2:(a.top+b.bottom)/2;
        return {distance:Math.abs(center(el)-gap), facing:(center(stop)-gap)*(b.top-a.top)>0,
          height:stop.getBoundingClientRect().height, free:getComputedStyle(stop).pointerEvents==='none'};
      },[from,to]);
      assert.ok(result.distance<6 && result.facing && result.height>=36 && result.free,JSON.stringify(result));
    }
    async function plane() {
      const replies=()=>page.evaluate(()=>window.results.filter(r=>r.kind==='paper'));
      if (scenario==='wary') {
        const item=page.locator('.prop-play[data-kind=borrow] .prop-item');
        await item.waitFor();
        assert.deepEqual(await item.evaluate(el=>[el.parentNode.dataset.lead,el.parentNode.dataset.owner]),['cards','runner']);
        await wait('[data-cause=guard]');
        const {starter,to}=await read();
        assert.deepEqual([starter,to],['runner','cards']);
        assert.equal(await page.locator('.prop-play[data-kind=guard][data-owner=runner] .prop-item').count(),1);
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
        await checkOffer(from,to);
        await wait('[data-story=tuck]');
        assert.equal((await read()).from,from);
        assert.deepEqual(await replies(),[{kind:'paper',lead:from,to,reply:'decline',end:'keep',result:'done',owner:from}]);
        await prop.waitFor({state:'detached'});
        return;
      }
      await wait('[data-story=relent]');
      await checkOffer(from,to);
      if(scenario==='cancel-offer') {
        await page.keyboard.press('Escape');
        assert.deepEqual(await replies(),[]);
        return;
      }
      await handsAt('paper-relent',.715,'peer',false);
      assert.equal(await page.locator('.prop-answer').evaluate(e=>e.getBoundingClientRect().height),0);
      if(scenario==='cancel-reach' || scenario==='tap-reach') {
        if(scenario==='tap-reach') await useLink('.app-card[data-key="'+to+'"]');
        else await page.keyboard.press('Escape');
        assert.deepEqual(await replies(),[]);
        return;
      }
      await wait('[data-story=throw]');
      assert.deepEqual(await replies(),[]);
      await handsAt('story-throw',.65,'peer',true);
      if (scenario==='cancel-catch') {
        await page.emulateMedia({reducedMotion:'reduce'});
        await prop.waitFor({state:'detached',timeout:1000});
        assert.deepEqual(await replies(),[]);
        await page.emulateMedia({reducedMotion:'no-preference'});
        return;
      }
      await wait('[data-story=tuck]');
      assert.equal((await read()).from,to);
      assert.deepEqual(await replies(),[{kind:'paper',lead:from,to,reply:'relent',end:'keep',result:'done',owner:to}]);
      await prop.waitFor({state:'detached'});
    }
    async function returnFlight() {
      await page.waitForFunction(()=>!!document.querySelector('.application-gallery[data-story=accept]'),null,{timeout:45000});
      const {from,to}=await read();
      await handsAt('story-throw',.69,'peer',true);
      await handsAt('story-return',.12,'peer',true);
      const back=await read();
      assert.deepEqual([back.from,back.to],[to,from]);
      const replies=()=>page.evaluate(()=>window.results.filter(r=>r.kind==='paper'));
      assert.deepEqual(await replies(),[]);
      if(scenario==='cancel-return') {
        await page.keyboard.press('Escape');
        assert.deepEqual(await replies(),[{kind:'paper',lead:from,to,reply:'accept',end:'return',result:'interrupted'}]);
        return;
      }
      await handsAt('story-return',.8,'giver',true);
      await wait('[data-story=tuck]');
      assert.equal((await read()).from,from);
      assert.deepEqual(await replies(),[{kind:'paper',lead:from,to,reply:'accept',end:'return',owner:from,result:'done'}]);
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
    async function interruptTug() {
      // Use a real point at the moving link. The target must remain usable
      // even during the short moment when both children grip the toy.
      await page.waitForFunction(()=>{
        const motion=document.querySelector('.prop-play[data-kind=borrow] .prop-item')?.getAnimations()[0];
        return motion && motion.effect.getComputedTiming().progress>=.65;
      });
      assert.equal(await page.locator('.prop-play .gripping').evaluateAll(els=>
        els.filter(el=>getComputedStyle(el).opacity==='1').length),2,'both hands grip before the release');
      await useLink('.walking');
      assert.deepEqual(await page.evaluate(()=>window.results.filter(r=>r.kind==='bond')),[]);
    }
    async function useLink(card) {
      const point = await page.locator(card+' .card-primary').evaluate(el=>{
        const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        if (!el.contains(document.elementFromPoint(x,y))) throw Error('link covered');
        el.addEventListener('click',e=>{
          window.used=!e.defaultPrevented && e.isTrusted && el.pathname;
          e.preventDefault();
        });
        return {x,y,href:el.pathname};
      });
      if(phone) await page.touchscreen.tap(point.x,point.y);
      else await page.mouse.click(point.x,point.y);
      await page.locator('.prop-play').waitFor({state:'detached',timeout:1000});
      assert.equal(await page.evaluate(()=>window.used),point.href);
    }
    if (scenario==='interrupt-tug') await interruptTug();
    else if (scenario==='return' || scenario==='cancel-return') await returnFlight();
    else if (['tuck','cancel-fold','cancel-offer','cancel-reach','tap-reach','cancel-catch','wary'].includes(scenario)) await plane();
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
    visit(1440,1103,'interrupt-tug'),visit(390,977,'interrupt-tug'),
    visit(390,1430,'tuck'),visit(390,1430,'cancel-fold'),visit(390,1430,'cancel-offer'),visit(390,8453,'wary'),
    visit(390,1430,'cancel-reach'),visit(390,1430,'cancel-catch'),visit(1440,8453,'return'),
    visit(1440,8453,'cancel-return'), visit(390,1430,'tap-reach')]);
} finally {await browser.close();}
