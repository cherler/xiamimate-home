// Measure the same visible gesture on a cold visit and an ordinary cached visit.
// The API is blocked for both. Navigation timing includes waiting for the HTML.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL(process.argv[2] || 'http://127.0.0.1:8769/');
const local = ['localhost', '127.0.0.1'].includes(url.hostname);
assert.ok(local || url.origin === 'https://xiamimate.com');
const rounds = Number(process.argv[3] || 1);
const latency = Number(process.env.RTT || 0);
const rate = Number(process.env.KBPS || 0);
const browser = await chromium.launch(process.env.CHROME_CHANNEL ? {channel:process.env.CHROME_CHANNEL} : {});

function observe(seed) {
  if (seed) Math.random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const q = s => document.querySelector(s);
  const log = window.arrival = { shift:0 };
  if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
    new PerformanceObserver(list=>{
      for (const e of list.getEntries()) if (!e.hadRecentInput) log.shift+=e.value;
    }).observe({type:'layout-shift',buffered:true});
  }
  const visible = el=>{
    if (!el) return false;
    const r=el.getBoundingClientRect();
    return r.width>0 && r.bottom>0 && r.top<innerHeight && r.left>=0 && r.right<=innerWidth+1;
  };
  function sample() {
    const at=Math.round(performance.now());
    if (q('.scene-control')?.dataset.director) log.director??=at;
    const entry=q('.app-card:not([hidden]) .card-primary');
    if (!log.entry && visible(entry)) {
      const r=entry.getBoundingClientRect();
      if (entry.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))) log.entry=at;
    }
    if (!log.filters && visible(q('.gallery-filters:not([hidden])'))) log.filters=at;
    const item=q('.habit-item');
    if (item && !log.gesture) {
      log.cue??=at;
      const svg=item.querySelector('svg');
      if (visible(svg) && getComputedStyle(item).opacity*getComputedStyle(svg).opacity>.25) {
        log.gesture=at;
        log.who=item.closest('.app-card').dataset.key;
        log.kind=item.dataset.habit;
      }
    }
    if (!log.gesture || !log.director) requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}

function result() {
  const log=window.arrival, nav=performance.getEntriesByType('navigation')[0];
  const res=performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin+'/'));
  const ms=v=>Math.round(v);
  const fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
  const resources=res.map(e=>[new URL(e.name).pathname,ms(e.startTime),ms(e.responseEnd),e.transferSize]);
  return {...log,shift:+log.shift.toFixed(4),fcp:fcp&&ms(fcp),ttfb:ms(nav.responseStart),html:ms(nav.responseEnd),
    dcl:ms(nav.domContentLoadedEventEnd),load:ms(nav.loadEventEnd),protocol:nav.nextHopProtocol,
    scripts:res.filter(r=>/\.m?js$/.test(new URL(r.name).pathname)).length,resources};
}

async function visit(width,round) {
  const phone=width<600;
  const p=await browser.newPage({viewport:{width,height:phone?844:950},isMobile:phone,hasTouch:phone,
    colorScheme:phone?'dark':'light',reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const session=await p.context().newCDPSession(p);
  await session.send('Network.enable');
  await session.send('Network.setBlockedURLs',{urls:['https://api.xiamimate.com/*']});
  if (latency || rate) await session.send('Network.emulateNetworkConditions',{
    offline:false,latency,downloadThroughput:rate ? rate*1000/8 : -1,uploadThroughput:-1,
  });
  await p.addInitScript(observe,local?431+round*546:0);
  try {
    for (const cache of ['cold','warm']) {
      if (cache==='warm') await p.goto('about:blank');
      await p.goto(url.href,{waitUntil:'commit',timeout:45000});
      await p.waitForFunction(()=>window.arrival?.gesture && window.arrival.director,undefined,{timeout:45000});
      await p.waitForLoadState('load',{timeout:15000}).catch(()=>{});
      await p.waitForTimeout(180);
      const data=await p.evaluate(result);
      console.log(JSON.stringify({width,cache,round,latency,rate,errors,...data}));
      assert.deepEqual(errors,[]);
      assert.ok(data.entry && data.filters && data.director);
    }
  } finally {await p.close();}
}

try {
  for (let round=0;round<rounds;round++) {
    for(const w of [1440,390]) await visit(w,round);
  }
} finally {await browser.close();}
