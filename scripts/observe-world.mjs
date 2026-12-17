// Run against a local static copy. Never send a benchmark to the live director.
import { strict as assert } from 'node:assert';
import { summarize } from './world-metrics.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL(process.argv[2] || 'http://127.0.0.1:8769/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname));
const seconds = Number(process.argv[3] ?? 75);
assert.ok(Number.isFinite(seconds) && seconds >= 5);
const browser = await chromium.launch(process.env.CHROME_CHANNEL ? {channel:process.env.CHROME_CHANNEL} : {});

function fixture(stage, mode, i) {
  const [lead, partner=null] = stage.cast;
  const meta = {id:(1000+i).toString(16).padStart(12,'0'),model:'MiniMax-M3.1-Flash',delivery:'generated'};
  if (stage.recess.execution.wishes) {
    const want = partner ? ['curiosity','play','company'][i%3] : 'practice';
    return {...meta,wishes:mode==='empty'?[]:[{lead,partner,want}]};
  }
  return {...meta,scenes:[{lead,partner,intent:'探头看看',line:'',motive:partner?'notice':'practice',
    ms:2400,rest:8,beats:[[22,1,-1,1,0,0,0],[46,1,0,-1,2,-1,1],[76,0,0,0,1,0,-1]]}]};
}

async function observe(width,mode,seed) {
  const phone=width<600;
  const page=await browser.newPage({viewport:{width,height:phone?844:950},isMobile:phone,
    hasTouch:phone,colorScheme:phone?'dark':'light',reducedMotion:'no-preference'});
  const errors=[], calls=[], cache=new Map();
  let reused=0;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const req=route.request();
    if (new URL(req.url()).origin===url.origin) return route.continue();
    if (!req.url().endsWith('/api/home/cards/plan')) return route.abort();
    const data=req.postDataJSON(),i=calls.length;
    calls.push(data.recess.execution.wishes?'wish':'score');
    if (mode==='offline') return route.abort();
    if (mode==='slow') await new Promise(r=>setTimeout(r,11000));
    let json=fixture(data,mode,i);
    if (mode==='reused' && json.wishes) {
      const key=data.axis+'/'+data.cast.join(',');
      const prior=cache.get(key);
      if (prior) {
        json={...prior,delivery:'reused'};
        reused++;
      } else {
        const [lead,partner]=data.cast;
        if (partner) json.wishes=[{lead,partner,want:'company'},{lead:partner,partner:lead,want:'play'}];
        cache.set(key,json);
      }
    }
    if (!page.isClosed()) await route.fulfill({json,headers:{'Access-Control-Allow-Origin':url.origin}});
  });
  await page.addInitScript(seed=>{
    Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    const rec=window.samples={frames:[],outcomes:[],moments:[],start:null};
    let previous='';
    document.addEventListener('card-outcome',e=>rec.outcomes.push(e.detail),true);
    const q=s=>document.querySelector(s);
    setInterval(()=>{
      if (!q('.scene-control')?.dataset.director) return;
      rec.start??=performance.now();
      const d=q('.application-gallery').dataset;
      const walk=document.querySelectorAll('.app-card.walking').length;
      const zone=d.story?'flight':d.recess||d.encounter||'';
      const who=d.starter||d.from||d.visitor||'';
      const key=d.cause||d.cue||zone;
      const state=[d.cue,d.starter,d.watching,d.echo,d.answer,d.story,d.from,d.to,d.cause].join('/');
      if (state!==previous && (d.watching || d.echo || d.story || d.answer)) {
        const {cue,starter,watching,echo,answer,story,from,to,cause}=d;
        rec.moments.push({at:Math.round(performance.now()-rec.start),cue,starter,watching,echo,answer,story,from,to,cause});
      }
      previous=state;
      let blocked=0, links=0;
      if (!key) {
        for (const a of document.querySelectorAll('.app-card:not([hidden]) a.card-primary')) {
          const r=a.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
          if (!r.width||y<80||y>=innerHeight||x<0||x>=innerWidth) continue;
          links++;
          if(!a.contains(document.elementFromPoint(x,y)))blocked++;
        }
      }
      const overlap=walk>(d.recess==='swap'||d.recess==='chase'?2:1) || !!(d.story && d.recess);
      rec.frames.push({at:Math.round(performance.now()-rec.start),who,key,overlap,blocked,links});
    },100);
  },seed);
  await page.goto(url.href);
  await page.waitForFunction(()=>window.samples.start!==null);
  await page.waitForFunction(ms=>performance.now()-window.samples.start>=ms,seconds*1000,{timeout:seconds*1000+6000});
  const {frames,outcomes,moments}=await page.evaluate(()=>window.samples);
  await page.locator('.scene-control').click();
  await page.waitForTimeout(400);
  const remains=await page.locator('.walking,.habit-antenna,.habit-item,.caught-blush,.story-flight,.prop-play,.jade-dragon').count();
  const total=await page.locator('.app-card:visible').count();
  const stopped=await page.locator('.scene-control').getAttribute('aria-pressed')==='false';
  await page.close();
  const windows=[...new Set([5,25,seconds])].filter(t=>t<=seconds).map(t=>summarize(frames,t));
  const offered=[...cache.values()].reduce((n,plan)=>n+plan.wishes.length,0);
  return {width,mode,seed,calls,outcomes,windows,moments,errors,stopped,remains,total,offered,reused};
}

try {
  const modes=(process.env.MODES||'fast,slow,offline').split(',');
  assert.ok(modes.every(mode=>['fast','slow','offline','empty','reused'].includes(mode)));
  const seed=Number(process.env.WORLD_SEED||431);
  const results=await Promise.all([1440,390].flatMap(w=>modes.map(mode=>observe(w,mode,seed))));
  console.log(JSON.stringify(results,null,2));
  for(const r of results){
    const all=r.windows.at(-1);
    assert.ok(r.stopped && !r.remains && r.total===9 && !r.errors.length);
    assert.ok(all.largestGap<1000 && r.calls.length>0);
    assert.ok(!all.overlap && !all.blocked && all.links>0 && all.firstMs!==null && all.firstMs<5000);
    const attempts=r.moments.filter(m=>m.echo && !m.answer);
    for (const [i,m] of attempts.entries()) {
      // A look can start up to two seconds before it is committed. Allow
      // a sample's slack at either end when checking the 24s memory.
      assert.ok(r.moments.some(look=>look.starter===m.to && look.watching===m.starter && look.cue===m.echo
        && m.at-look.at>=3700 && m.at-look.at<=26200),'the same neighbor must first see this gesture');
      const samePair=old=>[old.starter,old.to].every(id=>id===m.starter || id===m.to);
      assert.ok(attempts.slice(0,i).every(old=>m.at-old.at>=(samePair(old)?49800:20800)),
        'a copy cannot immediately bounce to another onlooker');
    }
    if (r.mode==='reused' && r.offered) {
      const ended=r.outcomes.filter(e=>e.kind==='wish' && e.result!=='waiting');
      if (r.width===390 && seconds>=75) assert.ok(r.reused>0,'repeat the compact response at least once');
      assert.ok(ended.length<=r.offered,'a reused batch must not restart an old invitation');
    }
  }
} finally { await browser.close(); }
